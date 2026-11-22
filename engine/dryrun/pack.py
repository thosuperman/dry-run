"""Build opponent packs (the only thing the web app reads).

A pack holds, for one opponent defending one map: the map silhouette, the sightline graph, baseline hazards,
calibration weights, and the opponent's historical defensive rounds as per-second positions.
GRID-derived packs are restricted data: they are written to web/public/packs/local/ (gitignored).
"""
from __future__ import annotations
import collections, json, math
from pathlib import Path
from .storage import atomic_write
import numpy as np
from .geometry import CELL, SECONDS, cell_id
from . import model

ROLE = {}
for n in 'jett raze reyna phoenix yoru neon iso waylay'.split(): ROLE[n] = 'duelist'
for n in 'sova breach skye kay/o fade gekko tejo'.split(): ROLE[n] = 'initiator'
for n in 'brimstone omen viper astra harbor clove'.split(): ROLE[n] = 'controller'
for n in 'killjoy cypher sage chamber deadlock vyse veto'.split(): ROLE[n] = 'sentinel'

# Mechanical changes measured in the dataset itself (gate/cooldown_by_patch.py). Only behaviour observed in the
# data is stated; we do not quote patch notes we have not verified.
PATCH_NOTES = [dict(
    patch='11.08', status='observed in data',
    change='fast recasts (<55 s) of Recon Bolt, Haunt and Fault Line fell from about 45% to about 12% of recasts '
           'after this patch, consistent with longer initiator cooldowns',
    abilities=['recon-bolt', 'haunt', 'fault-line'])]

HMAX = 60       # most recent defensive rounds kept per opponent/map
NMIN = 15       # below this the app abstains


def walkable(rounds: list[dict], min_count: int = 3):
    cnt = collections.Counter()
    for r in rounds:
        for _, snap in r['samples'][::3]:
            for _, x, y, _a in snap:
                if x is not None:
                    cnt[int(cell_id(x, y))] += 1
    cells = sorted(c for c, n in cnt.items() if n >= min_count)
    return cells


def _logit(p):
    p = np.clip(p, 1e-4, 1 - 1e-4); return np.log(p / (1 - p))


def fit_logistic(X, y, l2=1e-3, iters=50):
    X = np.column_stack([np.ones(len(X)), X]); w = np.zeros(X.shape[1])
    for _ in range(iters):
        p = 1 / (1 + np.exp(-X @ w)); W = p * (1 - p)
        H = X.T @ (X * W[:, None]) + l2 * np.eye(len(w)); g = X.T @ (p - y) + l2 * w
        w -= np.linalg.solve(H, g)
    return w


def map_model(rounds: list[dict], ks=(10, 20, 30), graph_exclude: frozenset = frozenset()) -> dict:
    """Map-level artefacts: sightline graph at the K chosen on a chronological calibration slice, h0, calibration.
    Series in graph_exclude (the perspective team's own series) do not contribute sightlines, so replaying one of
    our own rounds in self-scout is never judged with sightlines learned from that same round's gunfire."""
    rounds = sorted(rounds, key=lambda r: r['date'])
    split = int(len(rounds) * 0.7)
    fit, cal = rounds[:split], rounds[split:]
    cnt = model.sightline_counts([r for r in fit if r['sid'] not in graph_exclude])
    h0 = model.baseline_hazard(fit)
    hist_by = collections.defaultdict(list)
    for r in rounds:
        hist_by[r['def_team']].append((r['date'], r['sid'], r))
    best = None
    for K in ks:
        vis = model.visible_set(cnt, K)
        X, y = [], []
        for r in cal[::3]:
            hist = [model.history_arrays(h, h['dfn']) for d, sid, h in hist_by[r['def_team']] if d < r['date'] and sid != r['sid']][-HMAX:]
            if len(hist) < NMIN:
                continue
            hopp = model.opponent_hazard(hist, h0)
            rx, ry = route_causal(r)
            fc = model.first_contact(r); T = fc if fc is not None else r['end']
            for s in range(0, int(min(T, SECONDS - 1)) + 1):
                st, _ = model.exposure(rx[s], ry[s], hist, vis, s)
                e, sf = np.nansum(st == 1), np.nansum(st == 0)
                if e + sf == 0:
                    continue
                X.append((_logit(hopp[s]), e / (e + sf))); y.append(1.0 if (fc is not None and int(fc) == s) else 0.0)
        if len(y) < 300:
            continue
        X = np.array(X); y = np.array(y); w = fit_logistic(X, y)
        p = 1 / (1 + np.exp(-(w[0] + X @ w[1:])))
        ll = -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))
        if best is None or ll < best[0]:
            best = (ll, K, w, len(y))
    K = best[1] if best else 20
    return dict(K=K, vis=model.visible_set(cnt, K), h0=h0, calib=(best[2].tolist() if best else None),
                calib_rows=(best[3] if best else 0), walk=walkable(rounds))


def route_causal(r: dict):
    """Attackers' positions per second using only snapshots at or before that second (no look-ahead)."""
    st, pos = model.round_tracks(r)
    S = np.arange(SECONDS, dtype=float)
    X = np.full((SECONDS, 5), np.nan); Y = np.full((SECONDS, 5), np.nan)
    for k, p in enumerate(r['att'][:5]):
        a = pos.get(p)
        if a is None:
            continue
        j = np.searchsorted(a[:, 0], S, side='right') - 1; jj = np.clip(j, 0, len(a) - 1)
        fresh = (j >= 0) & (S - a[jj, 0] <= 4.0) & (a[jj, 3] > 0) & ~np.isnan(a[jj, 1])
        X[fresh, k] = a[jj[fresh], 1]; Y[fresh, k] = a[jj[fresh], 2]
    return X, Y


def scouting(r: dict, players: list[str], seconds: int = SECONDS) -> dict:
    """Scouting layers for one round, indexed by the position of each player in `players`.

    util: [t, k, ability, x, y, aim_x, aim_y] for every ability cast by those players before `seconds`
          (cast position and aim, not the landing spot, which no feed records).
    op:   [k, first, last] seconds in which the player's inventory showed an Operator.
    opk:  [t, k, x, y, target_x, target_y] Operator kills by those players.
    """
    idx = {p: k for k, p in enumerate(players)}
    util = [[round(c[0], 1), idx[c[1]], c[5], int(round(c[3])), int(round(c[4])), round(c[7], 2), round(c[8], 2)]
            for c in r.get('casts', []) if c[1] in idx and len(c) >= 9 and c[0] < seconds and c[5]]
    # Inventories are only complete in full states (buy-phase end, plants, round end), so a holder who dies mid-round
    # is last *seen* with the Operator at the buy. Holding is taken to run from the buy until the holder's death, or
    # the round's end, unless a later full state already shows it (the window then ends at that last sighting).
    death = {c[3]: c[0] for c in sorted(r['contacts'], reverse=True) if c[1] == 'kil'}
    end = r.get('end', seconds)
    op = []
    for p, (first, last) in (r.get('op') or {}).items():
        if p not in idx:
            continue
        stop = min(death.get(p, end), end) if first <= 1.0 else last
        op.append([idx[p], round(first, 1), round(max(last, stop), 1)])
    opk = [[round(c[0], 1), idx[c[2]], int(round(c[4])), int(round(c[5])), int(round(c[6])), int(round(c[7]))]
           for c in r['contacts'] if c[1] == 'kil' and c[8] == 'operator' and c[2] in idx and c[0] < seconds]
    return dict(util=util, op=op, opk=opk)


def team_pack(team_id: str, team_name: str, map_name: str, rounds: list[dict], mm: dict, labels: dict) -> dict:
    mine = sorted([r for r in rounds if r['def_team'] == team_id], key=lambda r: (r['date'], r['sid'], r['round']))[-HMAX:]
    hist = []
    for r in mine:
        h = model.history_arrays(r, r['dfn'])
        xs = np.where(np.isnan(h['X']), -1e9, np.round(h['X'])).astype(int)
        ys = np.where(np.isnan(h['Y']), -1e9, np.round(h['Y'])).astype(int)
        obs = (h['O'] * (1 << np.arange(h['O'].shape[1]))).sum(axis=1).astype(int)
        opp = [labels['teams'].get(t, t) for t, sd in r['sides'].items() if sd == 'attacker']
        agents = [r['agents'].get(p, '') for p in r['dfn']]
        hist.append(dict(
            id=f"{r['sid']}-{r['game'][:8]}-{r['round']}", series=r['sid'], round=r['round'], date=r['date'],
            patch=r.get('patch', ''), event=labels['event'].get(r['sid'], ''), vs=opp[0] if opp else '',
            until=round(h['until'], 2), contact=(round(h['contact'], 2) if h['contact'] is not None else None),
            won=(r['winner'] == team_id), plant=(round(r['plant'], 1) if r['plant'] is not None else None),
            defenders=[dict(agent=a, role=ROLE.get(a.lower(), 'other'), name=labels.get('players', {}).get(p, ''))
                       for a, p in zip(agents, r['dfn'])],
            x=xs.tolist(), y=ys.tolist(), obs=obs.tolist(),
            buy=int((r.get('loadout') or {}).get(team_id, 0)),
            plant_xy=([int(round(v)) for v in r['plant_xy']] if r.get('plant_xy') else None),
            **scouting(r, r['dfn'])))
    hopp = model.opponent_hazard([model.history_arrays(r, r['dfn']) for r in mine], mm['h0']) if mine else mm['h0']
    return dict(kind='pack', version=2, mode='grid-local',
                notice='Derived from licensed GRID hackathon data. Local use during the hackathon only. Do not share or commit.',
                map=dict(name=map_name, cell=CELL, walk=mm['walk']),
                vis=dict(K=mm['K'], pairs=mm['vis'].tolist()),
                team=dict(id=team_id, name=team_name), side='defender', seconds=SECONDS,
                h0=[round(float(v), 5) for v in mm['h0']], hopp=[round(float(v), 5) for v in hopp],
                calib=dict(w=mm['calib'], features=['intercept', 'logit_hopp', 'exposure'], rows=mm['calib_rows']),
                min_rounds=NMIN, patch_notes=PATCH_NOTES, history=hist)


OWN_MAX = 40   # most recent own attack rounds per map


def own_rounds(map_rounds: list[dict], own_ids: set, labels: dict, limit: int = OWN_MAX) -> list[dict]:
    """Our team's real attack rounds on this map, as causal attacker tracks (stale positions are dropped)."""
    mine = sorted([r for r in map_rounds if any(t in own_ids for t, sd in r['sides'].items() if sd == 'attacker')],
                  key=lambda r: (r['date'], r['sid'], r['round']))[-limit:]
    out = []
    for r in mine:
        team = [t for t, sd in r['sides'].items() if sd == 'attacker' and t in own_ids][0]
        X, Y = route_causal(r)
        fc = model.first_contact(r)
        fk = next((c for c in sorted(r['contacts']) if c[1] == 'kil'), None)
        out.append(dict(
            id=f"{r['sid']}-{r['game'][:8]}-{r['round']}", series=r['sid'], round=r['round'], date=r['date'], patch=r.get('patch', ''),
            event=labels['event'].get(r['sid'], ''), vs=labels['teams'].get(r['def_team'], r['def_team']),
            contact=(round(fc, 2) if fc is not None else None), won=(r['winner'] == team),
            opening=(None if fk is None else r['teams'].get(fk[2]) == team), plant=(round(r['plant'], 1) if r['plant'] is not None else None),
            agents=[r['agents'].get(p, '') for p in r['att'][:5]],
            x=np.where(np.isnan(X), -1e9, np.round(X)).astype(int).tolist(),
            y=np.where(np.isnan(Y), -1e9, np.round(Y)).astype(int).tolist()))
    return out


def write_json(obj, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    atomic_write(path, json.dumps(obj, separators=(',', ':')).encode())
