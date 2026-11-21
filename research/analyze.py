"""Analyse bench.py output: bootstrap CIs, calibration, coverage tiers, abstention, failure patterns. Aggregates only."""
import sys, pickle, collections, random
import numpy as np
res = pickle.load(open(sys.argv[1], 'rb'))
def ll(p, y): p = np.clip(p, 1e-6, 1 - 1e-6); return -(y * np.log(p) + (1 - y) * np.log(1 - p))
MODELS = ['B0', 'B1', 'B2', 'M', 'M_naive']

def pooled(fold=None):
    rows, y, P = [], [], collections.defaultdict(list)
    for (f, m), d in res.items():
        if fold and f != fold: continue
        rows += d['rows']; y.append(d['y'])
        for k in MODELS: P[k].append(d['preds'][k])
    return rows, np.concatenate(y), {k: np.concatenate(v) for k, v in P.items()}

def boot(rows, y, P, a, b, B=1000, seed=0):
    """series-level bootstrap of mean log-loss difference a-b (negative = a better) and relative skill."""
    u, indices = np.unique([r['sid'] for r in rows], return_inverse=True)
    la, lb = ll(P[a], y), ll(P[b], y)
    count = np.bincount(indices)
    baseline = np.bincount(indices, weights=lb)
    delta = np.bincount(indices, weights=la - lb)
    draws = np.random.default_rng(seed).integers(len(u), size=(B, len(u)))
    totals = delta[draws].sum(axis=1)
    diffs = totals / count[draws].sum(axis=1)
    skills = -totals / baseline[draws].sum(axis=1)
    return la.mean() - lb.mean(), np.percentile(diffs, [2.5, 97.5]), np.mean(skills), np.percentile(skills, [2.5, 97.5]), len(u)

for fold in ('F1', 'F2', None):
    rows, y, P = pooled(fold)
    if not len(y): continue
    print(f'\n######## {"ALL folds" if fold is None else fold}: {len(y)} contact-free seconds, {int(y.sum())} first contacts, {len({r["sid"] for r in rows})} eval series')
    for k in MODELS: print(f'  {k:8s} mean logloss {ll(P[k], y).mean():.4f}   brier {np.mean((P[k]-y)**2):.5f}')
    for a, b in (('M', 'B1'), ('M', 'B2'), ('M', 'B0'), ('B2', 'B1'), ('M', 'M_naive')):
        d, ci, sk, skci, n = boot(rows, y, P, a, b)
        print(f'  {a} vs {b}: logloss diff {d:+.4f} (95% CI {ci[0]:+.4f}..{ci[1]:+.4f}); skill {sk:+.1%} (CI {skci[0]:+.1%}..{skci[1]:+.1%}); series={n}')

rows, y, P = pooled(None)
print('\n######## calibration (all folds, per-second hazard, model M), deciles of prediction')
q = np.quantile(P['M'], np.linspace(0, 1, 11))
for i in range(10):
    m = (P['M'] >= q[i]) & (P['M'] <= q[i + 1]) if i == 9 else (P['M'] >= q[i]) & (P['M'] < q[i + 1])
    print(f'  decile {i+1:2d}: predicted {P["M"][m].mean():.3f}  observed {y[m].mean():.3f}  (n={m.sum()}, B1 predicted {P["B1"][m].mean():.3f})')
top = P['M'] >= np.quantile(P['M'], 0.9)
print(f'  lift: top-10% M seconds contact rate {y[top].mean():.3f} vs overall {y.mean():.3f} (x{y[top].mean()/y.mean():.2f})')
topb = P['B1'] >= np.quantile(P['B1'], 0.9)
print(f'  lift: top-10% B1 seconds contact rate {y[topb].mean():.3f} (x{y[topb].mean()/y.mean():.2f})')

print('\n######## by map (all folds): logloss skill of M over B1 (series bootstrap)')
for (f, m) in sorted(res):
    d = res[(f, m)]; rr = d['rows']; yy = d['y']; PP = d['preds']
    dd, ci, sk, skci, n = boot(rr, yy, PP, 'M', 'B1', B=400)
    print(f'  {f} {m:8s} K={d["K"]:2d} seconds {len(yy):6d} contacts {int(yy.sum()):5d} series {n:3d}: skill {sk:+.1%} (CI {skci[0]:+.1%}..{skci[1]:+.1%})  abst {dict(d["abst"])}')

print('\n######## by evidence coverage tier (all folds)')
unk = np.array([r['unk'] for r in rows]); neff = np.array([r.get('n_eff', 0) for r in rows])
for name, m in (('unknown share < 20%', unk < .2), ('unknown 20-50%', (unk >= .2) & (unk < .5)), ('unknown >= 50%', unk >= .5),
                ('n_eff < 10', neff < 10), ('n_eff 10-29', (neff >= 10) & (neff < 30)), ('n_eff >= 30', neff >= 30)):
    if m.sum() < 200: print(f'  {name:22s} n={m.sum()} (too few)'); continue
    lm, lb = ll(P['M'][m], y[m]).mean(), ll(P['B1'][m], y[m]).mean()
    print(f'  {name:22s} n={m.sum():6d} share {m.mean():5.1%}  M {lm:.4f}  B1 {lb:.4f}  skill {(lb-lm)/lb:+.1%}')

print('\n######## abstention rule: abstain when n_eff < 10 or unknown share >= 50%')
ab = (neff < 10) | (unk >= .5)
for name, m in (('answered', ~ab), ('abstained', ab)):
    lm, lb = ll(P['M'][m], y[m]).mean(), ll(P['B1'][m], y[m]).mean()
    print(f'  {name:10s} share {m.mean():5.1%}  skill M vs B1 {(lb-lm)/lb:+.1%}')

print('\n######## by round phase (all folds)')
s = np.array([r['s'] for r in rows])
for lo, hi in ((0, 10), (10, 20), (20, 40), (40, 90)):
    m = (s >= lo) & (s < hi)
    if m.sum() < 200: continue
    lm, lb = ll(P['M'][m], y[m]).mean(), ll(P['B1'][m], y[m]).mean()
    print(f'  {lo:2d}-{hi:2d}s n={m.sum():6d} contact rate {y[m].mean():.3f}  M pred {P["M"][m].mean():.3f}  skill {(lb-lm)/lb:+.1%}')


print('\n######## candidate abstention rules (all folds)')
for name, abm in (('n_eff < 5', neff < 5), ('n_eff < 8', neff < 8), ('n_eff < 10', neff < 10),
                  ('n_eff < 10 or unknown >= 50% (v1)', (neff < 10) | (unk >= .5)), ('n_eff < 8 or s >= 40', (neff < 8) | (s >= 40))):
    a = ~abm
    sa = (ll(P['B1'][a], y[a]).mean() - ll(P['M'][a], y[a]).mean()) / ll(P['B1'][a], y[a]).mean()
    sw = (ll(P['B1'][abm], y[abm]).mean() - ll(P['M'][abm], y[abm]).mean()) / ll(P['B1'][abm], y[abm]).mean()
    print(f'  {name:36s} withheld {abm.mean():5.1%}  answered skill {sa:+.1%}  withheld skill {sw:+.1%}')

print('\n######## failure patterns (all folds)')
e = np.array([r['e_sl'] for r in rows])
fp = (P['M'] >= np.quantile(P['M'], .95)) & (y == 0); fn = (P['M'] <= np.quantile(P['M'], .5)) & (y == 1)
print(f'  confident false alarms (top-5% risk, no contact that second): {fp.sum()} ({fp.sum()/max((P["M"] >= np.quantile(P["M"], .95)).sum(),1):.0%} of top-5%)')
print(f'    their median exposure {np.median(e[fp]):.2f}, median second {np.median(s[fp]):.0f}, median unknown share {np.median(unk[fp]):.2f}')
print(f'  missed contacts (risk below median yet contact): {fn.sum()} of {int(y.sum())} contacts ({fn.sum()/y.sum():.0%})')
print(f'    their median exposure {np.median(e[fn]):.2f}, median second {np.median(s[fn]):.0f}, median unknown share {np.median(unk[fn]):.2f}')
mp = collections.Counter(r['map'] for r, f in zip(rows, fn) if f)
print('    missed contacts by map: ' + ', '.join(f'{k} {v}' for k, v in mp.most_common(6)))
