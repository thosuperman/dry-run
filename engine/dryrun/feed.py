"""Stream a GRID VALORANT series feed into compact per-round records (local use only; never commit outputs)."""
from __future__ import annotations
import io, json
from datetime import datetime
from pathlib import Path
import zstandard


def _ts(s: str) -> float:
    return datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()


def envelopes(path: Path):
    with open(path, 'rb') as fh:
        reader = zstandard.ZstdDecompressor().stream_reader(fh)
        for line in io.TextIOWrapper(reader, encoding='utf-8'):
            yield json.loads(line)


def _pos(state):
    return ((state or {}).get('game') or {}).get('position')


def extract_rounds(path: Path) -> list[dict]:
    """One record per completed round: sides, roster/agents, snapshots of all 10 positions, contacts, casts, plant."""
    rounds, cur, rolled = [], None, set()
    for env in envelopes(path):
        t = _ts(env['occurredAt'])
        for e in env['events']:
            ty = e['type']; ss = e.get('seriesState')
            g = ss['games'][-1] if ss and ss.get('games') else None
            if ty == 'series-!started-game':
                rolled.add((e.get('target') or {}).get('id'))
            if ty == 'round-ended-freezetime' and g:
                teams = {pl['id']: tm['id'] for tm in g['teams'] for pl in tm['players']}
                agents = {pl['id']: ((pl.get('character') or {}).get('name') or '') for tm in g['teams'] for pl in tm['players']}
                seg = (g.get('segments') or [{}])[-1]
                sides = {tm['id']: tm.get('side') for tm in seg.get('teams', [])} or {tm['id']: tm.get('side') for tm in g['teams']}
                cur = dict(game=g['id'], map=g['map']['name'], round=len(g.get('segments') or []), start=t,
                           sides=sides, teams=teams, agents=agents, samples=[], contacts=[], casts=[], plant=None, winner=None)
                continue
            if cur is None:
                continue
            if g:
                snap = tuple((pl['id'], (pl.get('position') or {}).get('x'), (pl.get('position') or {}).get('y'), pl.get('alive', True))
                             for tm in g['teams'] for pl in tm['players'])
                if not cur['samples'] or cur['samples'][-1][1] != snap:
                    cur['samples'].append((t - cur['start'], snap))
            a, tg = e.get('actor') or {}, e.get('target') or {}
            if ty in ('player-damaged-player', 'player-killed-player'):
                ap, tp = _pos(a.get('state')), _pos(tg.get('state'))
                at, tt = cur['teams'].get(a.get('id')), cur['teams'].get(tg.get('id'))
                if ap and tp and at and tt and at != tt:
                    cur['contacts'].append((t - cur['start'], ty[7:10], a['id'], tg['id'], ap['x'], ap['y'], tp['x'], tp['y']))
            elif ty == 'player-used-ability':
                ap = _pos(a.get('state'))
                if ap:
                    cur['casts'].append((t - cur['start'], a.get('id'), e['id'], ap['x'], ap['y']))
            elif ty == 'player-completed-plantBomb' and cur['plant'] is None:
                cur['plant'] = t - cur['start']
            elif ty == 'team-won-round':
                cur['winner'] = a.get('id')
            elif ty == 'game-ended-round':
                cur['end'] = t - cur['start']; rounds.append(cur); cur = None
    return [r for r in rounds if r['game'] not in rolled]
