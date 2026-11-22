"""dryrun CLI.

  dryrun extract   --data ../stl-hackathon-2026-grid-starter   # stream all VAL series into a local cache (outside the repo)
  dryrun packs     --data ... --opponents-of Cloud9            # build packs for Cloud9's opponents (local, gitignored)
  dryrun synthetic --out web/public/packs/synthetic            # public demo packs from a made-up map
"""
from __future__ import annotations
from typing import Any
import argparse, collections, csv, hashlib, json, os, pickle, sys
from multiprocessing import Pool
from pathlib import Path
from .storage import atomic_write


def _default_cache(data: Path) -> Path:
    return data.parent / '.dryrun-cache'


def _digest(path: Path) -> str:
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def dataset_digest(data: Path, cache: Path, series_ids) -> str:
    """Fingerprint the actual round caches and metadata used to fit local packs."""
    digest = hashlib.sha256()
    for name in ('val/series.csv', 'meta/games.csv', 'meta/teams.csv'):
        digest.update(f'{name} {_digest(data / name)}\n'.encode())
    for p in sorted(cache.glob('*.pkl')):
        if p.stem in series_ids:
            digest.update(f'{p.name} {_digest(p)}\n'.encode())
    return digest.hexdigest()


def _extract_one(args):
    from .feed import extract_rounds
    src, dst = args
    manifest = dst.with_suffix('.sha256')
    key = 'round-cache-v3 ' + _digest(src)
    if manifest.exists() and dst.exists():
        if manifest.read_text() == key + ' ' + _digest(dst):
            return 0
    rounds = extract_rounds(src)
    payload = pickle.dumps(rounds)
    atomic_write(dst, payload)
    atomic_write(manifest, (key + ' ' + hashlib.sha256(payload).hexdigest()).encode())
    return len(rounds)


def cmd_extract(a):
    data = Path(a.data); cache = Path(a.cache) if a.cache else _default_cache(data)
    cache.mkdir(parents=True, exist_ok=True)
    jobs = [(p, cache / (p.name.split('_')[1] + '.pkl')) for p in sorted((data / 'val').glob('events_*_grid.jsonl.zst'))]
    if not jobs:
        sys.exit(f'No VALORANT event feeds found under {data / "val"}')
    with Pool(a.workers) as pool:
        n = sum(pool.map(_extract_one, jobs))
    print(f'extracted {len(jobs)} series ({n} new rounds) into {cache}')


def load_rounds(data: Path, cache: Path):
    series = {r['series_id']: r for r in csv.DictReader(open(data / 'val' / 'series.csv', encoding='utf-8'))}
    games_meta = [r for r in csv.DictReader(open(data / 'meta' / 'games.csv', encoding='utf-8')) if r['title'] == 'val']
    patch = {r['game_id']: r['patch'] for r in games_meta}
    # GRID marks some series invalid (feed problems, incomplete or duplicated sessions); the organizers advise checking it.
    invalid = {r['game_id'] for r in games_meta if r.get('session_valid', 'True') == 'False'}
    teams = {r['team_id']: r['name'] for r in csv.DictReader(open(data / 'meta' / 'teams.csv', encoding='utf-8')) if r['title'] == 'val'}
    rounds = []
    for f in sorted(cache.glob('*.pkl')):
        sid = f.stem
        if sid not in series:
            continue
        for r in pickle.loads(f.read_bytes()):
            if not r.get('end') or len(r['samples']) < 3 or r['game'] in invalid:
                continue
            att = [p for p, tm in r['teams'].items() if r['sides'].get(tm) == 'attacker']
            dfn = [p for p, tm in r['teams'].items() if r['sides'].get(tm) == 'defender']
            dt = [tm for tm, sd in r['sides'].items() if sd == 'defender']
            if len(att) != 5 or len(dfn) != 5 or not dt:
                continue
            r.update(sid=sid, date=series.get(sid, {}).get('scheduled_start', '9999')[:10], patch=patch.get(r['game'], ''),
                     att=att, dfn=dfn, def_team=dt[0])
            rounds.append(r)
    players = {r['player_id']: r['name'] for r in csv.DictReader(open(data / 'meta' / 'players.csv', encoding='utf-8')) if r['title'] == 'val'}
    labels = dict(teams=teams, players=players, event={k: v['event'] for k, v in series.items()})
    return rounds, labels


def cmd_packs(a):
    from . import pack
    data = Path(a.data); cache = Path(a.cache) if a.cache else _default_cache(data)
    out = Path(a.out)
    rounds, labels = load_rounds(data, cache)
    teams = labels['teams']
    target_ids = {i for i, n in teams.items() if n == a.opponents_of}
    if not target_ids: sys.exit(f'unknown team {a.opponents_of!r}')
    perspective = '-'.join(sorted(target_ids))
    games = [g for g in csv.DictReader(open(data / 'meta' / 'games.csv', encoding='utf-8')) if g['title'] == 'val']
    opp = collections.Counter()
    for g in games:
        if g['team1_id'] in target_ids: opp[g['team2_id']] += 1
        elif g['team2_id'] in target_ids: opp[g['team1_id']] += 1
    by_map = collections.defaultdict(list)
    for r in rounds:
        by_map[r['map']].append(r)
    idx_path = out / 'index.json'
    index: dict[str, Any] = json.loads(idx_path.read_text()) if idx_path.exists() else dict(kind='index', mode='grid-local', packs=[])
    index['packs'] = [p for p in index['packs'] if p.get('perspective', a.opponents_of) != a.opponents_of]
    own_series = frozenset(r['sid'] for r in rounds if set(r['sides']) & target_ids)
    provenance = dict(dataset_sha256=dataset_digest(data, cache, labels['event']), pack_schema=1,
                      perspective=a.opponents_of, graph_excludes_own_series=True)
    mm_cache = {}
    for tid, _n in opp.most_common(a.max_opponents):
        counts = collections.Counter(r['map'] for r in rounds if r['def_team'] == tid)
        for m, c in counts.most_common(a.maps_per_opponent):
            if c < pack.NMIN:
                continue
            if m not in mm_cache:
                print(f'map model {m} ...', flush=True); mm_cache[m] = pack.map_model(by_map[m], graph_exclude=own_series)
            p = pack.team_pack(tid, teams.get(tid, tid), m, by_map[m], mm_cache[m], labels)
            p['provenance'] = provenance
            fn = f"{perspective}_{tid}_{m}.json"; pack.write_json(p, out / fn)
            index['packs'].append(dict(file=fn, team=teams.get(tid, tid), map=m, rounds=len(p['history']),
                                       perspective=a.opponents_of, latest=p['history'][-1]['date'] if p['history'] else ''))
            print(f'  {str(teams.get(tid, tid)):24s} {m:8s} {len(p["history"])} rounds -> {fn}', flush=True)
    pack.write_json(index, out / 'index.json')


def cmd_own(a):
    """Add our team's own attack rounds to existing local packs built for that perspective (no map refit needed)."""
    from . import pack
    data = Path(a.data); cache = Path(a.cache) if a.cache else _default_cache(data); out = Path(a.out)
    rounds, labels = load_rounds(data, cache)
    own_ids = {i for i, n in labels['teams'].items() if n == a.team}
    if not own_ids: sys.exit(f'unknown team {a.team!r}')
    idx = json.loads((out / 'index.json').read_text())
    by_map = collections.defaultdict(list)
    for r in rounds: by_map[r['map']].append(r)
    signature = dataset_digest(data, cache, labels['event'])
    names = collections.Counter(entry['file'] for entry in idx['packs'])
    for entry in idx['packs']:
        if entry.get('perspective') == a.team and names[entry['file']] > 1:
            sys.exit('Shared legacy pack filename. Rebuild packs for both perspectives before adding own rounds.')
    for entry in idx['packs']:
        if entry.get('perspective') != a.team: continue
        f = out / entry['file']; p = json.loads(f.read_text())
        if p.get('provenance', {}).get('dataset_sha256', signature) != signature:
            sys.exit('Dataset has changed. Rebuild opponent packs before adding own rounds.')
        own = pack.own_rounds(by_map[p['map']['name']], own_ids, labels)
        p['own'] = dict(team=a.team, rounds=own); pack.write_json(p, f)
        print(f"  {entry['file']}: {len(own)} own attack rounds on {p['map']['name']}")


def cmd_synthetic(a):
    from .synth import build_synthetic
    build_synthetic(Path(a.out), seed=a.seed)


def main(argv=None):
    ap = argparse.ArgumentParser(prog='dryrun')
    sub = ap.add_subparsers(required=True)
    e = sub.add_parser('extract'); e.add_argument('--data', required=True); e.add_argument('--cache'); e.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 2)); e.set_defaults(fn=cmd_extract)
    p = sub.add_parser('packs'); p.add_argument('--data', required=True); p.add_argument('--cache'); p.add_argument('--out', default='web/public/packs/local')
    p.add_argument('--opponents-of', default='Cloud9'); p.add_argument('--max-opponents', type=int, default=8); p.add_argument('--maps-per-opponent', type=int, default=3); p.set_defaults(fn=cmd_packs)
    o = sub.add_parser('own'); o.add_argument('--data', required=True); o.add_argument('--cache'); o.add_argument('--out', default='web/public/packs/local')
    o.add_argument('--team', default='Cloud9'); o.set_defaults(fn=cmd_own)
    s = sub.add_parser('synthetic'); s.add_argument('--out', default='web/public/packs/synthetic'); s.add_argument('--seed', type=int, default=7); s.set_defaults(fn=cmd_synthetic)
    a = ap.parse_args(argv); a.fn(a)


if __name__ == '__main__':
    main()
