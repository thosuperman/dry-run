"""Self-scout insight: would the archived evidence have flagged the routes Cloud9 actually took on attack?

For every Cloud9 / Cloud9 GC attack round:
  route   = Cloud9's real attacker positions, causal (no look-ahead), until the round's first contact
  history = the defending opponent's rounds on that map from series that started BEFORE this round's series
  graph   = sightline graph from all rounds except any Cloud9 series (no leakage from evaluated rounds)
  flag    = first second where >= 50% of fully observed historical rounds had eyes on a Cloud9 player,
            with at least 8 such rounds (the product's abstention rule)
Reports aggregates only.  Usage: python insight_c9.py DATA_DIR CACHE_DIR [--as-of]
"""
import sys, collections, math
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'engine'))
from dryrun.cli import load_rounds
from dryrun import model
from dryrun.pack import route_causal
from dryrun.geometry import SECONDS

DATA, CACHE = Path(sys.argv[1]), Path(sys.argv[2])
K, NMIN, MIN_EFF, HMAX = 20, 15, 8, 60
rounds, labels = load_rounds(DATA, CACHE)
teams = labels['teams']
c9 = {tid: n for tid, n in teams.items() if n in ('Cloud9', 'Cloud9 GC')}
c9_series = {r['sid'] for r in rounds if set(r['sides']) & set(c9)}
by_map = collections.defaultdict(list)
for r in rounds: by_map[r['map']].append(r)

def fisher_two_sided(a, b, c, d):
    """Fisher exact test for [[a, b], [c, d]]."""
    n1, n2, m1, n = a + b, c + d, a + c, a + b + c + d
    def p(x): return math.comb(m1, x) * math.comb(n - m1, n1 - x) / math.comb(n, n1)
    p0 = p(a); lo, hi = max(0, n1 - (n - m1)), min(n1, m1)
    return min(1.0, sum(p(x) for x in range(lo, hi + 1) if p(x) <= p0 + 1e-12))

def wilson(k, n, z=1.96):
    if n == 0: return (0, 1)
    p = k / n; d = 1 + z * z / n; c = (p + z * z / (2 * n)) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0, c - h), min(1, c + h))

rows = []
as_of = "--as-of" in sys.argv[3:]
print("Graph mode:", "prior neutral series only" if as_of else "fixed retrospective neutral graph")
for m, mr in by_map.items():
    att_rounds = [r for r in mr if [t for t, sd in r['sides'].items() if sd == 'attacker' and t in c9]]
    if not att_rounds: continue
    neutral = sorted((r for r in mr if r['sid'] not in c9_series), key=lambda h: h['date'])
    counts = collections.Counter()
    next_round = 0
    vis = model.visible_set(model.sightline_counts([] if as_of else neutral), K)
    hist_cache = {}
    for r in sorted(att_rounds, key=lambda h: h['date']):
        if as_of:
            start = next_round
            while next_round < len(neutral) and neutral[next_round]['date'] < r['date']:
                next_round += 1
            if next_round > start:
                counts.update(model.sightline_counts(neutral[start:next_round]))
                vis = model.visible_set(counts, K)
        c9_team = [t for t, sd in r['sides'].items() if sd == 'attacker' and t in c9][0]
        opp = r['def_team']
        prior = sorted([h for h in mr if h['def_team'] == opp and h['date'] < r['date'] and h['sid'] != r['sid']],
                       key=lambda h: (h['date'], h['sid'], h['round']))[-HMAX:]
        if len(prior) < NMIN:
            rows.append(dict(team=teams[c9_team], opp=teams.get(opp, opp), map=m, status='abstain-history')); continue
        key = (opp, r['date'])
        if key not in hist_cache:
            hist_cache[key] = [model.history_arrays(h, h['dfn']) for h in prior]
        hist = hist_cache[key]
        rx, ry = route_causal(r)
        fc = model.first_contact(r); T = fc if fc is not None else r['end']
        flag = None; flag5 = None; answered = 0; share_at_contact = None
        for s in range(0, int(min(T, SECONDS - 1)) + 1):
            st, _ = model.exposure(rx[s], ry[s], hist, vis, s)
            e, sf = int(np.nansum(st == 1)), int(np.nansum(st == 0))
            if e + sf < MIN_EFF: continue
            answered += 1
            if fc is not None and s == int(fc): share_at_contact = e / (e + sf)
            if e / (e + sf) >= 0.5 and flag is None: flag = s
            if e / (e + sf) >= 0.5 and flag5 is None and s >= 5: flag5 = s
        first_kill = next((c for c in sorted(r['contacts']) if c[1] == 'kil'), None)
        opening_won = None if first_kill is None else (r['teams'].get(first_kill[2]) == c9_team)
        rows.append(dict(team=teams[c9_team], opp=teams.get(opp, opp), map=m, status='ok' if answered else 'abstain-evidence',
                         flag=flag, flag5=flag5, sac=share_at_contact, contact=fc, won=(r['winner'] == c9_team), opening=opening_won, date=r['date'], plant=r['plant'] is not None))

ok = [x for x in rows if x['status'] == 'ok']
print(f'Cloud9 attack rounds: {len(rows)}; evaluated {len(ok)}; abstained (too little prior opponent history) '
      f'{sum(x["status"] == "abstain-history" for x in rows)}; abstained (no second with >= {MIN_EFF} observed rounds) {sum(x["status"] == "abstain-evidence" for x in rows)}')
print('evaluated by team:', dict(collections.Counter(x['team'] for x in ok)))
print('evaluated by opponent/map (top):', collections.Counter(f"{x['opp']} {x['map']}" for x in ok).most_common(12))

def table(name, sel):
    A = [x for x in ok if sel(x)]; B = [x for x in ok if not sel(x)]
    print(f'\n== split: {name} -> flagged {len(A)} vs not {len(B)}')
    for metric in ('won', 'opening', 'plant'):
        a = sum(1 for x in A if x[metric]); na = sum(1 for x in A if x[metric] is not None)
        b = sum(1 for x in B if x[metric]); nb = sum(1 for x in B if x[metric] is not None)
        if not na or not nb: continue
        pa, pb = a / na, b / nb; ca, cb = wilson(a, na), wilson(b, nb)
        p = fisher_two_sided(a, na - a, b, nb - b)
        print(f'  {metric:8s}: flagged {a}/{na} = {pa:.0%} [{ca[0]:.0%}-{ca[1]:.0%}]  vs  not flagged {b}/{nb} = {pb:.0%} [{cb[0]:.0%}-{cb[1]:.0%}]  diff {pa-pb:+.0%}  Fisher p={p:.3f}')

table('route flagged (>=50% exposure) at any time before first contact', lambda x: x['flag'] is not None)
table('route flagged by 0:15', lambda x: x['flag'] is not None and x['flag'] <= 15)
print('\n#### POST-HOC checks (added after seeing the result above; exploratory)')
table('sensitivity: flagged ignoring the first 5 s', lambda x: x['flag5'] is not None)
sub = [x for x in ok if x['sac'] is not None]
print(f'\nrounds with an exposure estimate at the real first-contact second: {len(sub)}')
ok_backup = ok
ok = sub
table('first fight at an EXPECTED spot (exposure >= 50% at that second) vs SURPRISE (< 50%)', lambda x: x['sac'] >= 0.5)
ok = ok_backup
lead = [x['contact'] - x['flag'] for x in ok if x['flag'] is not None and x['contact'] is not None]
if lead: print(f'\nlead time from flag to the real first fight: median {np.median(lead):.1f} s (p25 {np.percentile(lead,25):.1f}, p75 {np.percentile(lead,75):.1f}), n={len(lead)}')
for team in ('Cloud9', 'Cloud9 GC'):
    T = [x for x in ok if x['team'] == team]
    if T: print(f'{team}: {len(T)} rounds, flagged {sum(x["flag"] is not None for x in T)}, round win when flagged '
                f'{np.mean([x["won"] for x in T if x["flag"] is not None]) if any(x["flag"] is not None for x in T) else float("nan"):.0%}, '
                f'when not {np.mean([x["won"] for x in T if x["flag"] is None]) if any(x["flag"] is None for x in T) else float("nan"):.0%}')
print('\nper opponent/map (>= 15 evaluated rounds):')
g = collections.defaultdict(list)
for x in ok: g[(x['team'], x['opp'], x['map'])].append(x)
for (t, o, m), xs in sorted(g.items(), key=lambda kv: -len(kv[1])):
    if len(xs) < 15: continue
    f = [x for x in xs if x['flag'] is not None]; nf = [x for x in xs if x['flag'] is None]
    print(f'  {t} vs {o} on {m}: {len(xs)} rounds, flagged {len(f)} ({len(f)/len(xs):.0%}); win when flagged {sum(x["won"] for x in f)}/{len(f)}, not flagged {sum(x["won"] for x in nf)}/{len(nf)}; median flag {np.median([x["flag"] for x in f]) if f else float("nan"):.0f} s')

print('\n#### POST-HOC per-team breakdown (added after the v2 rerun; exploratory, not corrected for multiple tests)')
for team in ('Cloud9', 'Cloud9 GC'):
    ok = [x for x in ok_backup if x['team'] == team]
    table(f'{team}: route flagged before first contact', lambda x: x['flag'] is not None)
    sub_t = [x for x in ok if x['sac'] is not None]
    print(f'{team}: first fights with an estimate {len(sub_t)}; at a SURPRISE spot (< 50%) {sum(x["sac"] < 0.5 for x in sub_t)}')
    ok = sub_t
    table(f'{team}: first fight at an EXPECTED spot vs SURPRISE', lambda x: x['sac'] >= 0.5)
ok = ok_backup
