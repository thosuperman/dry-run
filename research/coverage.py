"""Priority 2: defender-position missingness. Prints aggregates only.

Usage: python coverage.py CACHE_DIR GRID_DIR
Definitions (per alive defender-second s in [0, 60) of a round, measured from barrier drop):
  observed_snapshot : some snapshot exists on both sides of s within a bracket <= G seconds
  observed_fresh    : the defender's own position value changed on both sides of s within <= G seconds
                      (stricter; a stationary defender is 'unobserved' here even if correctly placed)
"""
import sys, os, glob, pickle, csv, collections, math, random
import numpy as np
CACHE, D = sys.argv[1], sys.argv[2]
G = 4.0
ROLE = {}
for n in 'jett raze reyna phoenix yoru neon iso waylay'.split(): ROLE[n] = 'duelist'
for n in 'sova breach skye kay/o fade gekko tejo'.split(): ROLE[n] = 'initiator'
for n in 'brimstone omen viper astra harbor clove'.split(): ROLE[n] = 'controller'
for n in 'killjoy cypher sage chamber deadlock vyse veto'.split(): ROLE[n] = 'sentinel'
event = {r['series_id']: r['event'] for r in csv.DictReader(open(f'{D}/val/series.csv'))}
char = {}
for r in csv.DictReader(open(f'{D}/meta/rosters.csv')):
    if r['title'] == 'val': char[(r['game_id'], r['player_id'])] = r['character_name'].lower()
def source(sid):
    e = event.get(sid, '')
    if 'VCT Americas' in e and '2025' in e: return 'VCT Americas 2025 (1 Hz)'
    if 'Masters' in e: return 'Masters Toronto'
    return 'Game Changers'

files = sorted(glob.glob(os.path.join(CACHE, '*.pkl')))
random.Random(11).shuffle(files)
files = files[:200]
agg = collections.defaultdict(lambda: [0, 0, 0])   # key -> [n, obs_snapshot, obs_fresh]
roundsec_pattern = collections.Counter()            # per round-second: how many alive defenders observed (fresh)
batch = collections.Counter(); interchange = []
for f in files:
    sid = os.path.basename(f)[:-4]; src = source(sid)
    for r in pickle.load(open(f, 'rb')):
        samples = r['samples']
        if len(samples) < 3: continue
        st = np.array([t for t, _ in samples])
        # position update mechanism: how many players change position per snapshot
        prev = None
        for t, snap in samples:
            cur = {pid: (x, y) for pid, x, y, a in snap if a and x is not None}
            if prev is not None:
                ch = sum(1 for p, v in cur.items() if p in prev and prev[p] != v)
                batch[min(ch, 10)] += 1
            prev = cur
        defenders = [p for p, tm in r['teams'].items() if r['sides'].get(tm) == 'defender']
        contacts = np.array(sorted(c[0] for c in r['contacts'])) if r['contacts'] else np.array([])
        plant = r['plant']
        per_sec = collections.defaultdict(lambda: [0, 0])
        for pid in defenders:
            tr = [(t, x, y, a) for t, snap in samples for p, x, y, a in snap if p == pid and x is not None]
            if not tr: continue
            tt = np.array([p[0] for p in tr]); alive = np.array([p[3] for p in tr])
            death = tt[~alive][0] if (~alive).any() else 1e9
            chg = [tr[0][0]] + [tr[i][0] for i in range(1, len(tr)) if (tr[i][1], tr[i][2]) != (tr[i-1][1], tr[i-1][2])]
            chg = np.array(chg)
            if len(chg) > 2: interchange.extend(np.diff(chg)[:50].tolist())
            role = ROLE.get(char.get((r['game'], pid), ''), 'other')
            for s in range(0, 60):
                if s >= death or s >= r.get('end', 0): break
                i = np.searchsorted(st, s, side='right')
                snap_ok = 0 < i < len(st) and st[i] - st[i-1] <= G
                j = np.searchsorted(chg, s, side='right')
                fresh_ok = 0 < j < len(chg) and chg[j] - chg[j-1] <= G
                phase = '0-10s' if s < 10 else '10-20s' if s < 20 else '20-40s' if s < 40 else '40-60s'
                near = bool(len(contacts)) and bool((np.abs(contacts - s) <= 3).any())
                post = plant is not None and s >= plant
                x, y = tr[min(np.searchsorted(tt, s), len(tr)-1)][1:3]
                zone = f'{int(x//2000)},{int(y//2000)}'
                for key in (('ALL', ''), ('source', src), ('map', r['map']), ('role', role), ('phase', phase),
                            ('combat within 3s', near), ('post-plant', post), ('zone', zone), ('series', sid)):
                    a = agg[key]; a[0] += 1; a[1] += snap_ok; a[2] += fresh_ok
                ps = per_sec[s]; ps[0] += 1; ps[1] += fresh_ok
        for s, (n, k) in per_sec.items():
            roundsec_pattern['none' if k == 0 else 'all' if k == n else 'partial'] += 1

def show(dim, minn=2000, top=None):
    rows = [(k[1], v) for k, v in agg.items() if k[0] == dim and v[0] >= minn]
    rows.sort(key=lambda kv: kv[1][2] / kv[1][0])
    if top: rows = rows[:top] + [('...', None)] + rows[-top:]
    print(f'\n[{dim}]  defender-seconds | snapshot-bracket | fresh-change')
    for k, v in rows:
        if v is None: print('   ...'); continue
        print(f'  {str(k):28s} {v[0]:8d} | {v[1]/v[0]:6.1%} | {v[2]/v[0]:6.1%}')

print(f'series sampled: {len(files)}')
show('ALL'); show('source'); show('map'); show('role'); show('phase'); show('combat within 3s'); show('post-plant')
show('zone', minn=3000, top=4)
ser = sorted(v[2] / v[0] for k, v in agg.items() if k[0] == 'series' and v[0] > 500)
print(f'\n[series] fresh coverage across {len(ser)} series: p10 {np.percentile(ser,10):.1%}  median {np.median(ser):.1%}  p90 {np.percentile(ser,90):.1%}')
tot = sum(roundsec_pattern.values())
print('\n[round-seconds] fresh observation of alive defenders: ' + ', '.join(f'{k} {v/tot:.0%}' for k, v in roundsec_pattern.items()))
tot = sum(batch.values())
print('[update mechanism] players whose position changed per snapshot: ' + ', '.join(f'{k}:{batch[k]/tot:.0%}' for k in range(11)))
ic = np.array(interchange)
print(f'[update mechanism] time between a defender\'s position changes: p10 {np.percentile(ic,10):.2f}s  median {np.median(ic):.2f}s  p90 {np.percentile(ic,90):.2f}s')
