"""Reference implementation of the Dry Run exposure model (mirrored in web/src/model.ts).

Exposure of a route point p at second s against one historical opponent round h:
  exposed  - an observed, alive defender of h is within R_NEAR of p, or stands in a cell with an
             established sightline (seen >= K times in gunfire lines) to p's cell
  unknown  - not exposed, but at least one defender of h has no observation near s
             (missing is never treated as safe)
  safe     - not exposed and every defender of h is observed
A round h is only used before its own first contact (pre-contact setup behaviour).
"""
from __future__ import annotations
import collections
import numpy as np
from .geometry import CELL, SECONDS, R_NEAR, GAP, SPAWN_GUARD, cell_id, pair_key, NEIGHBOURS


def round_tracks(r: dict):
    st = np.array([t for t, _ in r['samples']])
    pos = collections.defaultdict(list)
    for t, snap in r['samples']:
        for p, x, y, a in snap:
            pos[p].append((t, np.nan if x is None else x, np.nan if y is None else y, 1.0 if a else 0.0))
    return st, {p: np.array(v) for p, v in pos.items()}


def first_contact(r: dict):
    return min(c[0] for c in r['contacts']) if r['contacts'] else None


def history_arrays(r: dict, players: list[str]) -> dict:
    """Per-second positions (interpolated between snapshots) and observed flags for the given players."""
    st, pos = round_tracks(r)
    S = np.arange(SECONDS, dtype=float)
    i = np.searchsorted(st, S, side='right'); ok = (i > 0) & (i < len(st))
    gap = np.where(ok, st[np.clip(i, 0, len(st) - 1)] - st[np.clip(i - 1, 0, len(st) - 1)], 1e9)
    n = len(players)
    X = np.full((SECONDS, n), np.nan); Y = np.full((SECONDS, n), np.nan); O = np.zeros((SECONDS, n), bool)
    for k, p in enumerate(players):
        a = pos.get(p)
        if a is None or len(a) < 2:
            continue
        m = ~np.isnan(a[:, 1])
        if m.sum() < 2:
            continue
        X[:, k] = np.interp(S, a[m, 0], a[m, 1]); Y[:, k] = np.interp(S, a[m, 0], a[m, 2])
        j = np.clip(np.searchsorted(a[:, 0], S, side='right') - 1, 0, len(a) - 1)
        O[:, k] = (a[j, 3] > 0) & (gap <= GAP) & ok
    fc = first_contact(r)
    until = min(fc if fc is not None else r['end'], r['end'], SECONDS)
    return dict(X=X, Y=Y, O=O, until=float(until), contact=fc)


def is_gunfire(c) -> bool:
    """True for weapon damage/kills. Ability damage (mollies, darts, grenades) can travel over walls, so it is
    not evidence of a line of sight. Older caches without a source field are kept as before."""
    if len(c) < 9 or not c[8]:
        return len(c) < 9
    from .feed import GUNS
    return c[8] in GUNS


def sightline_counts(rounds: list[dict]) -> collections.Counter:
    """Count gunfire lines (attacker cell <-> victim cell) with a one-cell blur on each end. Lines in the first
    SPAWN_GUARD seconds are spawn wallbangs, not sightlines, and are skipped."""
    cnt = collections.Counter()
    for r in rounds:
        for c in r['contacts']:
            if not is_gunfire(c) or c[0] < SPAWN_GUARD:
                continue
            a = int(cell_id(c[4], c[5])); b = int(cell_id(c[6], c[7]))
            for d in NEIGHBOURS:
                cnt[int(pair_key(a + d, b))] += 1
                cnt[int(pair_key(a, b + d))] += 1
    return cnt


def in_sorted(sorted_keys: np.ndarray, keys: np.ndarray) -> np.ndarray:
    """Membership test against a sorted key array (binary search; avoids re-sorting the graph on each call)."""
    if len(sorted_keys) == 0:
        return np.zeros(np.shape(keys), bool)
    i = np.clip(np.searchsorted(sorted_keys, keys), 0, len(sorted_keys) - 1)
    return sorted_keys[i] == keys


def visible_set(cnt: collections.Counter, k: int) -> np.ndarray:
    return np.array(sorted(key for key, v in cnt.items() if v >= k), dtype=np.int64)


def exposure(route_x: np.ndarray, route_y: np.ndarray, hist: list[dict], vis: np.ndarray, s: int):
    """Exposure status of one route point set (attackers at second s) against each usable history round.
    Returns arrays (status per round: 1 exposed, 0 safe, -1 unknown, nan unusable) and exposing defender index."""
    status = np.full(len(hist), np.nan); who = np.full(len(hist), -1)
    m = ~np.isnan(route_x)
    if not m.any():
        return status, who
    ax, ay = route_x[m], route_y[m]; ac = cell_id(ax, ay)
    for i, h in enumerate(hist):
        if s >= h['until']:
            continue
        DX, DY, DO = h['X'][s], h['Y'][s], h['O'][s]
        dc = np.where(np.isnan(DX), -1, cell_id(np.nan_to_num(DX), np.nan_to_num(DY)))
        dist = np.hypot(DX[:, None] - ax[None, :], DY[:, None] - ay[None, :])
        hit = ((dist <= R_NEAR) | (in_sorted(vis, pair_key(dc[:, None], ac[None, :])) & (dc[:, None] >= 0))) & DO[:, None]
        if hit.any():
            status[i] = 1; who[i] = int(np.argmax(hit.any(axis=1)))
        elif (~DO).any():
            status[i] = -1
        else:
            status[i] = 0
    return status, who


def baseline_hazard(rounds: list[dict]) -> np.ndarray:
    """Map-wide discrete first-contact hazard per second (rounds without contact censored at round end)."""
    ev = np.zeros(SECONDS + 1); risk = np.zeros(SECONDS + 1)
    for r in rounds:
        fc = first_contact(r); T = min(fc if fc is not None else r['end'], SECONDS)
        risk[:int(T) + 1] += 1
        if fc is not None and fc < SECONDS:
            ev[int(fc)] += 1
    return ((ev + 0.5) / (risk + 1.0))[:SECONDS]


def opponent_hazard(hist: list[dict], h0: np.ndarray, prior: float = 20.0) -> np.ndarray:
    """Opponent-specific first-contact hazard from its history, shrunk toward the map-wide hazard."""
    ev = np.zeros(SECONDS); risk = np.zeros(SECONDS)
    for h in hist:
        risk[:int(min(h['until'], SECONDS - 1)) + 1] += 1
        if h['contact'] is not None and h['contact'] < SECONDS:
            ev[int(h['contact'])] += 1
    return (ev + prior * h0) / (risk + prior)
