"""Leak-free chronological replay benchmark for Dry Run (claim B: encounter risk along a route).

Usage: python bench.py CACHE_DIR GRID_DIR OUT_TXT
Prints aggregate metrics only.

Unit of prediction: one second s of an evaluation round r while r is still contact-free.
Target: y = 1 if r's first cross-team damage/kill happens in [s, s+1).
Route ("the plan"): r's attackers' positions, CAUSAL (last snapshot <= s, stale <= G s, never interpolated forward).
Defender knowledge: ONLY the defending team's rounds on the same map from series that started strictly
  before r's series ("history"), each used only before its own first contact (pre-contact setup behaviour).
Sightline graph and model calibration: built only from series before the fold's cut date.
Folds (rolling origin): F1 train < 2025-07-15, eval 2025-07-15..2025-10-01; F2 train < 2025-10-01, eval >= 2025-10-01.
"""
import sys, os, glob, pickle, csv, math, collections, random
import numpy as np
CACHE, D, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
G = 4.0; R_NEAR = 800.0; CELL = 150.0; SMAX = 90; HMAX = 60; NMIN = 15
FOLDS = [('F1', '2025-07-15', '2025-10-01'), ('F2', '2025-10-01', '2099-01-01')]
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
out = open(OUT, 'w')
def P(*a):
    s = ' '.join(str(x) for x in a); print(s); out.write(s + '\n'); out.flush()

date = {r['series_id']: r['scheduled_start'][:10] for r in csv.DictReader(open(f'{D}/val/series.csv'))}
event = {r['series_id']: r['event'] for r in csv.DictReader(open(f'{D}/val/series.csv'))}
# Games in series GRID marked valid=false (feed problems, duplicated sessions) are excluded, as the organizers advise.
invalid = {r['game_id'] for r in csv.DictReader(open(f'{D}/meta/games.csv')) if r.get('session_valid', 'True') == 'False'}
rounds = []
for f in glob.glob(os.path.join(CACHE, '*.pkl')):
    sid = os.path.basename(f)[:-4]
    for r in pickle.load(open(f, 'rb')):
        if not r.get('end') or len(r['samples']) < 3 or r['game'] in invalid: continue
        r['sid'] = sid; r['date'] = date.get(sid, '9999')
        r['att'] = [p for p, tm in r['teams'].items() if r['sides'].get(tm) == 'attacker']
        r['dfn'] = [p for p, tm in r['teams'].items() if r['sides'].get(tm) == 'defender']
        dt = [tm for tm, sd in r['sides'].items() if sd == 'defender']
        if len(r['att']) != 5 or len(r['dfn']) != 5 or not dt: continue
        r['def_team'] = dt[0]
        r['y'] = min(c[0] for c in r['contacts']) if r['contacts'] else None
        rounds.append(r)
P(f'rounds usable: {len(rounds)}')

def cellid(x, y): return (np.floor(x / CELL).astype(np.int64) + 2048) * 4096 + (np.floor(y / CELL).astype(np.int64) + 2048)
def pairkey(a, b): lo = np.minimum(a, b); hi = np.maximum(a, b); return lo * (1 << 24) + hi

def tracks(r):
    st = np.array([t for t, _ in r['samples']])
    pos = {p: [] for p in r['att'] + r['dfn']}
    for t, snap in r['samples']:
        for p, x, y, a in snap:
            if p in pos: pos[p].append((t, np.nan if x is None else x, np.nan if y is None else y, 1.0 if a else 0.0))
    return st, {p: np.array(v) if v else None for p, v in pos.items()}

def history_arrays(r):
    """defender arrays for s = 0..SMAX-1: x, y, observed(bool); usable until own first contact."""
    st, pos = tracks(r)
    S = np.arange(SMAX, dtype=float)
    i = np.searchsorted(st, S, side='right'); ok = (i > 0) & (i < len(st))
    gap = np.where(ok, st[np.clip(i, 0, len(st)-1)] - st[np.clip(i-1, 0, len(st)-1)], 1e9)
    X = np.full((SMAX, 5), np.nan); Y = np.full((SMAX, 5), np.nan); O = np.zeros((SMAX, 5), bool)
    for k, p in enumerate(r['dfn']):
        a = pos.get(p)
        if a is None or len(a) < 2: continue
        m = ~np.isnan(a[:, 1])
        if m.sum() < 2: continue
        X[:, k] = np.interp(S, a[m, 0], a[m, 1]); Y[:, k] = np.interp(S, a[m, 0], a[m, 2])
        j = np.clip(np.searchsorted(a[:, 0], S, side='right') - 1, 0, len(a) - 1)
        alive = a[j, 3] > 0
        O[:, k] = alive & (gap <= G) & ok
    usable_until = min(r['y'] if r['y'] is not None else r['end'], r['end'], SMAX)
    return dict(X=X, Y=Y, O=O, C=np.where(np.isnan(X), -1, cellid(np.nan_to_num(X), np.nan_to_num(Y))), until=usable_until, date=r['date'], sid=r['sid'])

def route_causal(r):
    """attacker positions at s = 0..SMAX-1 using only snapshots at or before s (stale <= G)."""
    st, pos = tracks(r)
    S = np.arange(SMAX, dtype=float)
    X = np.full((SMAX, 5), np.nan); Y = np.full((SMAX, 5), np.nan)
    for k, p in enumerate(r['att']):
        a = pos.get(p)
        if a is None: continue
        j = np.searchsorted(a[:, 0], S, side='right') - 1
        okk = (j >= 0)
        jj = np.clip(j, 0, len(a) - 1)
        fresh = okk & (S - a[jj, 0] <= G) & (a[jj, 3] > 0) & ~np.isnan(a[jj, 1])
        X[fresh, k] = a[jj[fresh], 1]; Y[fresh, k] = a[jj[fresh], 2]
    return X, Y

def build_vis(train_rounds, K):
    cnt = collections.Counter()
    GUNS = {'classic', 'shorty', 'frenzy', 'ghost', 'sheriff', 'stinger', 'spectre', 'bucky', 'judge', 'bulldog',
            'guardian', 'phantom', 'vandal', 'marshal', 'outlaw', 'operator', 'ares', 'odin', 'melee', 'knife'}
    for r in train_rounds:
        for c in r['contacts']:
            if len(c) >= 9 and c[8] and c[8] not in GUNS:   # ability damage can travel over walls: not a sightline
                continue
            if c[0] < 2.0:   # spawn wallbangs right after the barriers drop: real fire, not a sightline
                continue
            a = cellid(np.array([c[4]]), np.array([c[5]]))[0]; b = cellid(np.array([c[6]]), np.array([c[7]]))[0]
            for d in (-4097, -4096, -4095, -1, 0, 1, 4095, 4096, 4097):
                cnt[pairkey(np.int64(a + d), np.int64(b))] += 1; cnt[pairkey(np.int64(a), np.int64(b + d))] += 1
    return {k: np.array(sorted(key for key, v in cnt.items() if v >= k), dtype=np.int64) for k in K}

def baseline_hazard(rs):
    """discrete hazard per second from first-contact times (Kaplan-Meier style, rounds without contact censored at end)."""
    ev = np.zeros(SMAX + 1); risk = np.zeros(SMAX + 1)
    for r in rs:
        T = r['y'] if r['y'] is not None else r['end']; T = min(T, SMAX)
        risk[:int(T) + 1] += 1
        if r['y'] is not None and r['y'] < SMAX: ev[int(r['y'])] += 1
    h = (ev + 0.5) / (risk + 1.0)
    return h[:SMAX]

def rows_for(r, hist, vis, h0, hopp):
    """feature rows for each contact-free second of r."""
    AX, AY = route_causal(r)
    T = r['y'] if r['y'] is not None else r['end']
    seconds = np.arange(int(min(T, SMAX - 1)) + 1)
    count = len(seconds)
    # Evaluate the same pair rule for all seconds at once. Axis order is time,
    # historical round, defender, attacker. A past round ends at its own first fight.
    ax, ay = AX[:count, None, None, :], AY[:count, None, None, :]
    def stack(key):
        return np.stack([h[key][:count] for h in hist], axis=1)
    live = seconds[:, None] < np.array([h['until'] for h in hist])[None, :]
    observed = stack('O')
    dx, dy, dc = stack('X'), stack('Y'), stack('C')
    valid = live[:, :, None, None] & observed[:, :, :, None] & ~np.isnan(ax)
    near = (np.hypot(dx[:, :, :, None] - ax, dy[:, :, :, None] - ay) <= R_NEAR) & valid
    cells = cellid(np.nan_to_num(ax), np.nan_to_num(ay))
    pairs = pairkey(dc[:, :, :, None], cells)
    check = valid & (dc[:, :, :, None] >= 0) & ~near
    hit = near.copy()
    if len(vis):
        keys = pairs[check]
        hit[check] = vis[np.minimum(np.searchsorted(vis, keys), len(vis) - 1)] == keys
    exposed = hit.any(axis=(2, 3))
    prox = near.any(axis=(2, 3))
    full = observed.all(axis=2) & live
    n_live = live.sum(axis=1)
    n_hit, n_prox = exposed.sum(axis=1), prox.sum(axis=1)
    effective = n_hit + (full & ~exposed).sum(axis=1)
    prox_eff = n_prox + (full & ~prox).sum(axis=1)
    has_route = (~np.isnan(AX[:count])).any(axis=1)
    rows = []
    for s in range(count):
        valid_row = bool(has_route[s] and n_live[s])
        row = dict(s=s, y=int(r['y'] is not None and int(r['y']) == s), h0=h0[s],
                   hopp=hopp[s], sid=r['sid'], map=r['map'], n_use=int(n_live[s]),
                   route_ok=bool(has_route[s]), e_sl=np.nan, e_px=np.nan, e_lo=np.nan, unk=np.nan)
        if valid_row:
            row.update(e_sl=n_hit[s] / max(effective[s], 1), e_px=n_prox[s] / max(prox_eff[s], 1),
                       e_lo=n_hit[s] / n_live[s], unk=(n_live[s] - effective[s]) / n_live[s],
                       n_eff=int(effective[s]))
        rows.append(row)
    return rows

def logit(p): p = np.clip(p, 1e-4, 1 - 1e-4); return np.log(p / (1 - p))
def fit_lr(X, y, l2=1e-3, iters=50):
    X = np.column_stack([np.ones(len(X)), X]); w = np.zeros(X.shape[1])
    for _ in range(iters):
        p = 1 / (1 + np.exp(-X @ w)); W = p * (1 - p)
        H = X.T @ (X * W[:, None]) + l2 * np.eye(len(w)); g = X.T @ (p - y) + l2 * w
        w -= np.linalg.solve(H, g)
    return w
def pred_lr(w, X): X = np.column_stack([np.ones(len(X)), X]); return 1 / (1 + np.exp(-X @ w))
def ll(p, y): p = np.clip(p, 1e-6, 1 - 1e-6); return -(y * np.log(p) + (1 - y) * np.log(1 - p))

def feats(rows, which):
    a = lambda k: np.array([r[k] for r in rows], float)
    if which == 'B0': return None
    if which == 'B1': return np.column_stack([logit(a('hopp'))])
    if which == 'B2': return np.column_stack([logit(a('hopp')), a('e_px')])
    if which == 'M': return np.column_stack([logit(a('hopp')), a('e_sl')])
    if which == 'M_naive': return np.column_stack([logit(a('hopp')), a('e_lo')])

def make_rows(rs, by_team, vis, h0, prior_rs):
    rows = []; abst = collections.Counter()
    for r in rs:
        hist = [h for h in by_team.get((r['def_team'], r['map']), []) if h['date'] < r['date'] and h['sid'] != r['sid']][-HMAX:]
        if len(hist) < NMIN: abst['too little opponent history'] += 1; continue
        # opponent historical first-contact hazard ("historical encounter frequency"), shrunk to map-wide
        ev = np.zeros(SMAX); risk = np.zeros(SMAX)
        for h in hist:
            T = int(min(h['until'], SMAX - 1)); risk[:T + 1] += 1
        for h in hist:
            if h.get('contact') is not None and h['contact'] < SMAX: ev[int(h['contact'])] += 1
        hopp = (ev + 20 * h0) / (risk + 20)
        rows.extend(rows_for(r, hist, vis, h0, hopp)); abst['evaluated'] += 1
    return rows, abst

all_res = {}
for name, cut, hi in FOLDS:
    P(f'\n================ fold {name}: train < {cut}, evaluate {cut} .. {hi} ================')
    for m in sorted({r['map'] for r in rounds}):
        tr = [r for r in rounds if r['map'] == m and r['date'] < cut]
        ev = [r for r in rounds if r['map'] == m and cut <= r['date'] < hi]
        if len(tr) < 400 or len(ev) < 150: continue
        tr.sort(key=lambda r: r['date']); split = int(len(tr) * 0.7)
        fit_part, cal_part = tr[:split], tr[split:]
        vis_all = build_vis(fit_part, [10, 20, 30])
        h0 = baseline_hazard(fit_part)
        by_team = collections.defaultdict(list)
        for r in sorted([r for r in rounds if r['map'] == m and r['date'] < hi], key=lambda r: r['date']):
            h = history_arrays(r); h['contact'] = r['y']; by_team[(r['def_team'], m)].append(h)
        best = None
        for K, vis in vis_all.items():
            cal_rows, _ = make_rows(cal_part, by_team, vis, h0, None)
            cr = [x for x in cal_rows if not np.isnan(x['e_sl'])]
            if len(cr) < 500: continue
            yv = np.array([x['y'] for x in cr], float)
            w = fit_lr(feats(cr, 'M'), yv); l = ll(pred_lr(w, feats(cr, 'M')), yv).mean()
            if best is None or l < best[0]: best = (l, K, cr)
        if best is None: P(f'{m}: not enough calibration rows'); continue
        _, K, cr = best; vis = vis_all[K]
        yc = np.array([x['y'] for x in cr], float)
        W = {k: fit_lr(feats(cr, k), yc) for k in ('B1', 'B2', 'M', 'M_naive')}
        ev_rows, abst = make_rows(ev, by_team, vis, h0, None)
        er = [x for x in ev_rows if not np.isnan(x['e_sl'])]
        if len(er) < 300: P(f'{m}: too few eval rows'); continue
        y = np.array([x['y'] for x in er], float)
        preds = {'B0': np.array([x['h0'] for x in er])}
        for k in W: preds[k] = pred_lr(W[k], feats(er, k))
        all_res[(name, m)] = dict(rows=er, preds=preds, y=y, K=K, abst=abst, n_ev=len(ev))
        P(f'{m}: K*={K} | eval rounds {len(ev)} ({dict(abst)}) | contact-free seconds {len(er)}, contacts {int(y.sum())}')
        for k, p in preds.items():
            P(f'    {k:8s} logloss {ll(p, y).mean():.4f}  brier {np.mean((p - y) ** 2):.5f}')
pickle.dump(all_res, open(OUT + '.pkl', 'wb'))
