"""Synthetic packs for the public demo. Contains no GRID data: map, teams, rounds and patches are invented.

The generator mimics properties measured on the real feed (RESEARCH.md §L): positions are only refreshed when
something happens, so defenders are mostly unobserved in quiet holding periods (~45% observed overall).
"""
from __future__ import annotations
import json, math
from pathlib import Path
import numpy as np
from .geometry import CELL, SECONDS, cell_id, pair_key

W, H = 84, 64   # cells (126 m x 96 m)


def _layout():
    """Walkable grid: attacker spawn (bottom), defender spawn (top), sites A (left) and B (right), mid, two lanes."""
    g = np.zeros((W, H), bool)
    def rect(x0, y0, x1, y1): g[x0:x1, y0:y1] = True
    rect(30, 2, 54, 10)      # attacker spawn
    rect(38, 10, 46, 40)     # mid corridor
    rect(10, 8, 18, 40)      # A lane
    rect(18, 8, 30, 12)      # spawn -> A lane
    rect(66, 8, 74, 40)      # B lane
    rect(54, 8, 66, 12)      # spawn -> B lane
    rect(6, 40, 26, 56)      # A site
    rect(58, 40, 78, 56)     # B site
    rect(26, 46, 58, 50)     # back connector (defender rotate)
    rect(36, 40, 48, 46)     # mid top
    rect(34, 54, 50, 62)     # defender spawn
    rect(40, 50, 44, 54)
    for x, y in ((12, 46), (20, 50), (64, 44), (72, 50), (44, 24)):   # boxes (cover)
        g[x:x + 2, y:y + 2] = False
    return g


def _los(g, a, b):
    (x0, y0), (x1, y1) = a, b
    n = max(abs(x1 - x0), abs(y1 - y0))
    if n == 0:
        return True
    for i in range(1, n):
        x = round(x0 + (x1 - x0) * i / n); y = round(y0 + (y1 - y0) * i / n)
        if not g[x, y]:
            return False
    return True


SETUPS = {   # five defender anchors (cell coords) per setup, plus a rotation (player, second, destination)
    '2-1-2':   ([(14, 46), (20, 52), (42, 43), (64, 46), (70, 52)], (2, 22, (66, 48))),
    'A stack': ([(10, 44), (16, 48), (22, 52), (42, 43), (68, 50)], (3, 18, (40, 48))),
    'B stack': ([(16, 50), (42, 43), (62, 44), (68, 48), (74, 52)], (1, 25, (20, 48))),
}
TEAMS = [('Team Nimbus', {'2-1-2': .55, 'A stack': .30, 'B stack': .15}),
         ('Team Cirrus', {'2-1-2': .25, 'A stack': .15, 'B stack': .60})]
EVENTS = ['Synthetic Cup · Groups', 'Synthetic Cup · Playoffs', 'Synthetic League · Week 3']


def _round(rng, g, setup, rid, date, patch, vs):
    anchors, (rp, rt, rdest) = SETUPS[setup]
    spawn = (42, 58)
    X = np.zeros((SECONDS, 5)); Y = np.zeros((SECONDS, 5))
    for k, (ax, ay) in enumerate(anchors):
        jitter = rng.normal(0, 0.8, 2)
        tgt = np.array([ax, ay]) + jitter
        arrive = rng.uniform(6, 12)
        for s in range(SECONDS):
            if s < arrive:
                f = s / arrive; p = np.array(spawn) * (1 - f) + tgt * f
            else:
                p = tgt + rng.normal(0, 0.15, 2)
            if k == rp and s >= rt:
                f = min(1.0, (s - rt) / 6.0); p = p * (1 - f) + np.array(rdest) * f
            X[s, k], Y[s, k] = (p + 0.5) * CELL
    contact = float(np.clip(rng.gamma(4, 5) + 6, 4, 80)) if rng.random() < .93 else None
    until = min(contact if contact is not None else 80.0, 80.0)
    # observation pattern: bursts around activity (start, events, contact), long unobserved quiet holds
    obs_s = np.zeros(SECONDS, bool); obs_s[:9] = rng.random(9) < .75
    for c in rng.uniform(8, until, size=int(rng.integers(2, 6))):
        obs_s[int(c):int(c) + 3] = True
    if contact is not None:
        obs_s[max(0, int(contact) - 2):int(contact) + 4] = True
    obs = np.where(obs_s, 31, 0)
    won = bool(rng.random() < .5)
    return dict(id=f'syn-{rid}', series=f'syn-{rid // 20}', round=rid % 20 + 1, date=date, patch=patch, event=EVENTS[rid % 3], vs=vs,
                until=round(until, 2), contact=(round(contact, 2) if contact is not None else None), won=won,
                plant=(round(contact + rng.uniform(5, 15), 1) if (contact and rng.random() < .4) else None),
                setup=setup,
                defenders=[dict(agent=a, role=r) for a, r in (('Warden', 'sentinel'), ('Lantern', 'initiator'), ('Veil', 'controller'),
                                                             ('Spark', 'duelist'), ('Anchor', 'sentinel'))],
                x=np.round(X).astype(int).tolist(), y=np.round(Y).astype(int).tolist(), obs=obs.astype(int).tolist())


OWN_STYLES = {   # (route waypoints in cells for 5 attackers, typical first-fight time, win prob) - invented
    'A rush':  ([[(42, 6), (22, 10), (14, 12), (14, 38), (16, 48)], [(40, 5), (20, 9), (12, 12), (12, 38), (10, 46)],
                 [(44, 6), (24, 10), (16, 12), (16, 36)], [(42, 6), (42, 20)], [(46, 6), (60, 10)]], 11, .42),
    'A split': ([[(42, 6), (22, 10), (14, 12), (14, 40)], [(43, 6), (42, 24), (42, 38), (40, 44), (30, 48)],
                 [(44, 6), (42, 26), (42, 38)], [(40, 6), (20, 9), (12, 14)], [(46, 6), (62, 10)]], 16, .5),
    'B slow':  ([[(44, 6), (60, 10), (70, 12), (70, 30), (70, 40), (66, 48)], [(46, 6), (62, 9), (72, 12), (72, 30), (74, 42)],
                 [(45, 6), (64, 10), (70, 26)], [(42, 6), (42, 22)], [(40, 6), (22, 10)]], 27, .57),
}


def _own_round(rng, rid, date, vs):
    style = rng.choice(list(OWN_STYLES), p=[.4, .3, .3])
    routes, t_fight, pwin = OWN_STYLES[style]
    slow = style == 'B slow'
    X = np.full((SECONDS, 5), -1e9); Y = np.full((SECONDS, 5), -1e9)
    for k, wp in enumerate(routes):
        pts = [np.array(p, float) + rng.normal(0, .6, 2) for p in wp]
        speed = (2.0 if slow else 3.6) * rng.uniform(.9, 1.1)            # cells per second
        t = 0.0; seg = []
        for a, b in zip(pts, pts[1:]):
            d = np.linalg.norm(b - a) / speed; seg.append((t, t + d, a, b)); t += d
        for s in range(SECONDS):
            pos = pts[-1]
            for t0, t1, a, b in seg:
                if t0 <= s <= t1: pos = a + (b - a) * ((s - t0) / max(t1 - t0, 1e-6)); break
            if rng.random() < .35 and s > 2: continue                     # positions only refresh on events
            X[s, k], Y[s, k] = (pos + .5) * CELL
    contact = float(np.clip(rng.normal(t_fight, 3), 3, 70))
    won = bool(rng.random() < pwin); opening = bool(rng.random() < (pwin + .05))
    return dict(id=f'own-{rid}', series=f'own-s{rid // 12}', round=rid % 12 + 1, date=date, patch='S1.1' if rid >= 10 else 'S1.0',
                event=EVENTS[rid % 3], vs=vs, contact=round(contact, 2), won=won, opening=opening,
                plant=(round(contact + rng.uniform(4, 12), 1) if won and rng.random() < .7 else None), style=style,
                agents=['Spark', 'Veil', 'Lantern', 'Warden', 'Anchor'], x=np.round(X).astype(int).tolist(), y=np.round(Y).astype(int).tolist())


# Invented abilities for the invented agents (no game content): the trap and sensor are "placeables".
SYN_UTIL = {0: 'tripline', 4: 'sensor', 2: 'veil-smoke', 1: 'scout-dart'}
SYN_NAMES = ['Ash', 'Brook', 'Cole', 'Dune', 'Echo']
OP_RATE = {'Team Nimbus': .45, 'Team Cirrus': .15}       # share of rounds where the invented sniper is bought


def _scouting(rng, h, team):
    """Invented utility casts, Operator windows and Operator kills for one synthetic round (separate RNG stream,
    so the original synthetic numbers are unchanged). Placeables sit near each anchor, towards the attackers."""
    X, Y = np.array(h['x'], float), np.array(h['y'], float)
    util = []
    for k, ability in SYN_UTIL.items():
        for _ in range(1 if ability in ('tripline', 'sensor') else int(rng.integers(1, 3))):
            t = float(rng.uniform(1, 7) if ability in ('tripline', 'sensor') else rng.uniform(6, 30))
            s = min(int(t), SECONDS - 1)
            x, y = X[s, k] + rng.normal(0, 90), Y[s, k] - abs(rng.normal(250, 90))
            aim = np.array([rng.normal(0, .4), -1.0]); aim /= np.linalg.norm(aim)
            util.append([round(t, 1), k, ability, int(x), int(y), round(float(aim[0]), 2), round(float(aim[1]), 2)])
    op, opk = [], []
    if rng.random() < OP_RATE[team]:
        k = 3
        op = [[k, 0.0, round(h['until'], 1)]]
        if h['contact'] is not None and rng.random() < .35:
            s = min(int(h['contact']), SECONDS - 1)
            opk = [[round(h['contact'], 1), k, int(X[s, k]), int(Y[s, k]), int(X[s, k] + rng.normal(0, 300)), int(Y[s, k] - rng.uniform(1500, 2500))]]
    return dict(util=sorted(util), op=op, opk=opk, buy=int(rng.choice([3900, 9800, 21500, 23800], p=[.1, .15, .45, .3])))


def build_synthetic(out: Path, seed: int = 7):
    rng = np.random.default_rng(seed)
    g = _layout()
    walk_cells = [(x, y) for x in range(W) for y in range(H) if g[x, y]]
    walk = sorted(int(cell_id((x + .5) * CELL, (y + .5) * CELL)) for x, y in walk_cells)
    # true line of sight from every plausible defender cell (sites, mid top, connector) to every walkable cell within 45 m
    dcells = [(x, y) for x, y in walk_cells if y >= 38]
    pairs = set()
    for a in dcells:
        for b in walk_cells:
            if math.dist(a, b) * CELL <= 4500 and _los(g, a, b):
                pairs.add(int(pair_key(cell_id((a[0] + .5) * CELL, (a[1] + .5) * CELL), cell_id((b[0] + .5) * CELL, (b[1] + .5) * CELL))))
    index = dict(kind='index', mode='synthetic', perspective='Your team', packs=[])
    for ti, (team, mix) in enumerate(TEAMS):
        hist = []
        for i in range(48):
            setup = rng.choice(list(mix), p=list(mix.values()))
            patch = 'S1.0' if i < 30 else 'S1.1'
            date = f'2026-0{1 + i // 12}-{1 + (i * 2) % 27:02d}'
            hist.append(_round(rng, g, setup, ti * 100 + i, date, patch, vs=['Team Stratus', 'Team Alto', 'Team Halo'][i % 3]))
        srng = np.random.default_rng(seed * 1000 + ti)
        for h in hist:
            h.update(_scouting(srng, h, team))
            for d, name in zip(h['defenders'], SYN_NAMES):
                d['name'] = name
        ev = np.zeros(SECONDS); risk = np.zeros(SECONDS)
        for h in hist:
            risk[:int(min(h['until'], SECONDS - 1)) + 1] += 1
            if h['contact'] is not None:
                ev[int(h['contact'])] += 1
        h0 = (ev + .5) / (risk + 1)
        pack = dict(kind='pack', version=2, mode='synthetic',
                    notice='Synthetic demo data. Invented map, teams and rounds; contains no GRID data.',
                    map=dict(name='Synthetic Range', cell=CELL, walk=walk), vis=dict(K=1, pairs=sorted(pairs)),
                    team=dict(id=f'syn-team-{ti}', name=team), side='defender', seconds=SECONDS,
                    h0=[round(float(v), 5) for v in h0], hopp=[round(float(v), 5) for v in h0],
                    calib=dict(w=[-0.4, 0.95, 1.6], features=['intercept', 'logit_hopp', 'exposure'], rows=0, synthetic=True),
                    min_rounds=15, patch_notes=[dict(patch='S1.1', change='Recon cooldown 40 s -> 60 s (invented for the demo)')],
                    history=hist,
                    own=dict(team='Your team', rounds=[_own_round(rng, ti * 100 + i, f'2026-0{1 + i // 10}-{2 + (i * 3) % 26:02d}', ['Team Stratus', 'Team Alto', 'Team Halo'][i % 3]) for i in range(30)]))
        fn = f'synthetic_{ti}.json'
        out.mkdir(parents=True, exist_ok=True)
        (out / fn).write_text(json.dumps(pack, separators=(',', ':')))
        index['packs'].append(dict(file=fn, team=team, map='Synthetic Range', rounds=len(hist)))
    (out / 'index.json').write_text(json.dumps(index, indent=1))
    print(f'synthetic packs written to {out}: {len(index["packs"])} packs, {len(pairs)} sightline pairs, {len(walk)} walkable cells')
