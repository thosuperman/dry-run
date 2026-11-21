"""Stream a GRID VALORANT series feed into compact per-round records (local use only; never commit outputs)."""
from __future__ import annotations
from typing import Any
import hashlib, io, json
from datetime import datetime
from pathlib import Path
import zstandard


def _ts(s: str) -> float:
    return datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()


def envelopes(path: Path):
    """Validated envelopes of the series' final transmission.

    A file can hold the series more than once: the feed restarts at sequence 1 with ``grid-started-feed``
    (two hackathon files hold an aborted session two days before the scheduled match). Only the last
    transmission is kept. Exact replayed envelopes are skipped; any other out-of-order sequence is an error.
    """
    expected_series = path.name.removeprefix('events_').removesuffix('_grid.jsonl.zst')
    previous = -1
    signatures: dict[int, bytes] = {}
    transmission: list[dict[str, Any]] = []
    with path.open('rb') as fh, zstandard.ZstdDecompressor().stream_reader(fh) as reader:
        for line_number, line in enumerate(io.TextIOWrapper(reader, encoding='utf-8'), 1):
            try:
                envelope = json.loads(line)
                sequence = envelope['sequenceNumber']
                if str(envelope['seriesId']) != expected_series:
                    raise ValueError('seriesId differs from filename')
                if type(sequence) is not int or sequence < 0:
                    raise ValueError('invalid sequenceNumber')
                events = envelope['events']
                if not isinstance(events, list) or any(not isinstance(e.get('type'), str) for e in events):
                    raise ValueError('invalid event types')
                _ts(envelope['occurredAt'])
                signature = hashlib.sha256(line.strip().encode()).digest()
                if signatures.get(sequence) == signature:
                    continue
                if sequence <= previous:
                    if sequence == 1 and any(e['type'] == 'grid-started-feed' for e in events):
                        transmission, signatures = [], {}          # the feed restarted: a later transmission
                    else:
                        raise ValueError('conflicting or out-of-order sequenceNumber')
                signatures[sequence] = signature
                previous = sequence
            except (KeyError, ValueError, TypeError, AttributeError) as error:
                raise ValueError(f'{path.name}, line {line_number}: {error}') from error
            transmission.append(envelope)
    if previous < 0:
        raise ValueError(f'{path.name}: empty feed')
    yield from transmission


def _pos(state: dict[str, Any] | None) -> dict[str, Any] | None:
    return ((state or {}).get('game') or {}).get('position')


GUNS = {'classic', 'shorty', 'frenzy', 'ghost', 'sheriff', 'stinger', 'spectre', 'bucky', 'judge', 'bulldog',
        'guardian', 'phantom', 'vandal', 'marshal', 'outlaw', 'operator', 'ares', 'odin', 'melee', 'knife'}


def _source(actor: dict, ty: str) -> str:
    """Weapon or ability that caused the damage/kill, from the actor's state delta ('' if unknown)."""
    g = ((actor.get('stateDelta') or {}).get('game') or {})
    if ty == 'player-damaged-player':
        src = g.get('damageDealtSources') or []
        return ((src[0].get('source') or {}).get('name') or '').lower() if src else ''
    wk = g.get('weaponKills') or ((actor.get('stateDelta') or {}).get('round') or {}).get('weaponKills') or {}
    return next(iter(wk), '').lower() if wk else ''


def extract_rounds(path: Path) -> list[dict]:
    """One record per completed round: sides, roster/agents, snapshots of all 10 positions, contacts, casts, plant."""
    rounds: list[dict[str, Any]] = []; rolled: set = set()
    cur: dict[str, Any] | None = None; t0 = 0.0          # t0: start of the current round (freeze time ended)
    for env in envelopes(path):
        t = _ts(env['occurredAt'])
        for e in env['events']:
            ty = e['type']; ss = e.get('seriesState')
            g: dict[str, Any] | None = ss['games'][-1] if ss and ss.get('games') else None
            if ty == 'series-!started-game':
                rolled.add((e.get('target') or {}).get('id'))
            if ty == 'round-ended-freezetime' and g is not None:
                teams = {pl['id']: tm['id'] for tm in g['teams'] for pl in tm['players']}
                agents = {pl['id']: ((pl.get('character') or {}).get('name') or '') for tm in g['teams'] for pl in tm['players']}
                seg = (g.get('segments') or [{}])[-1]
                sides = {tm['id']: tm.get('side') for tm in seg.get('teams', [])} or {tm['id']: tm.get('side') for tm in g['teams']}
                cur = dict(game=g['id'], map=g['map']['name'], round=len(g.get('segments') or []), start=t,
                           sides=sides, teams=teams, agents=agents, samples=[], contacts=[], casts=[], plant=None, winner=None)
                t0 = t
                continue
            if cur is None:
                continue
            if g:
                snap = tuple((pl['id'], (pl.get('position') or {}).get('x'), (pl.get('position') or {}).get('y'), pl.get('alive', True))
                             for tm in g['teams'] for pl in tm['players'])
                if not cur['samples'] or cur['samples'][-1][1] != snap:
                    cur['samples'].append((t - t0, snap))
            a, tg = e.get('actor') or {}, e.get('target') or {}
            if ty in ('player-damaged-player', 'player-killed-player'):
                ap, tp = _pos(a.get('state')), _pos(tg.get('state'))
                at, tt = cur['teams'].get(a.get('id')), cur['teams'].get(tg.get('id'))
                if ap and tp and at and tt and at != tt:
                    cur['contacts'].append((t - t0, ty[7:10], a['id'], tg['id'], ap['x'], ap['y'], tp['x'], tp['y'], _source(a, ty)))
            elif ty == 'player-used-ability':
                ap = _pos(a.get('state'))
                if ap:
                    cur['casts'].append((t - t0, a.get('id'), e['id'], ap['x'], ap['y']))
            elif ty == 'player-completed-plantBomb' and cur['plant'] is None:
                cur['plant'] = t - t0
            elif ty == 'team-won-round':
                cur['winner'] = a.get('id')
            elif ty == 'game-ended-round':
                cur['end'] = t - t0; rounds.append(cur); cur = None
    return [r for r in rounds if r['game'] not in rolled]
