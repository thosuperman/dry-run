"""Unit tests on hand-built rounds (no GRID data)."""
import numpy as np
from dryrun import model
from dryrun.geometry import SECONDS, cell_id, pair_key
from dryrun.pack import route_causal


def make_round(snaps, contacts=(), end=60.0, att=('a1', 'a2', 'a3', 'a4', 'a5'), dfn=('d1', 'd2', 'd3', 'd4', 'd5')):
    """snaps: list of (t, {pid: (x, y, alive)})"""
    samples = [(t, tuple((p, *pos) for p, pos in d.items())) for t, d in snaps]
    return dict(samples=samples, contacts=list(contacts), end=end, att=list(att), dfn=list(dfn))


def five(x, y, prefix='d'):
    return {f'{prefix}{i}': (x + i * 10, y, True) for i in range(1, 6)}


def test_history_usable_only_before_first_contact():
    r = make_round([(0, five(0, 0)), (1, five(0, 0))], contacts=[(12.5, 'dam', 'a1', 'd1', 0, 0, 1, 1)])
    h = model.history_arrays(r, r['dfn'])
    assert h['until'] == 12.5 and h['contact'] == 12.5


def test_unobserved_defender_is_unknown_never_safe():
    # snapshots at 0 s and 30 s only -> bracket of 30 s > GAP, so seconds 1..29 are unobserved
    r = make_round([(0, five(10000, 10000)), (30, five(10000, 10000))])
    h = model.history_arrays(r, r['dfn'])
    vis = np.array([], dtype=np.int64)
    st, _ = model.exposure(np.array([0.0]), np.array([0.0]), [h], vis, 10)
    assert st[0] == -1          # far away but unobserved: unknown, not safe


def test_observed_far_defender_is_safe_and_near_is_exposed():
    snaps = [(t, five(10000, 10000)) for t in np.arange(0, 40, 0.5)]
    h = model.history_arrays(make_round(snaps), [f'd{i}' for i in range(1, 6)])
    vis = np.array([], dtype=np.int64)
    st, _ = model.exposure(np.array([0.0]), np.array([0.0]), [h], vis, 10)
    assert st[0] == 0
    st, who = model.exposure(np.array([10010.0]), np.array([10300.0]), [h], vis, 10)
    assert st[0] == 1 and who[0] == 0   # within 8 m of d1


def test_sightline_makes_far_pair_exposed():
    snaps = [(t, five(10000, 10000)) for t in np.arange(0, 40, 0.5)]
    h = model.history_arrays(make_round(snaps), [f'd{i}' for i in range(1, 6)])
    vis = np.array([pair_key(cell_id(10010, 10000), cell_id(0, 0))], dtype=np.int64)
    st, who = model.exposure(np.array([0.0]), np.array([0.0]), [h], vis, 10)
    assert st[0] == 1 and who[0] == 0


def test_route_causal_has_no_lookahead():
    snaps = [(0, {**five(0, 0, 'a'), **five(5000, 0)}), (10, {**five(9000, 0, 'a'), **five(5000, 0)})]
    r = make_round(snaps); r['att'] = [f'a{i}' for i in range(1, 6)]
    X, Y = route_causal(r)
    assert X[3, 0] == 10        # last snapshot at or before 3 s (a1 at x=10), never interpolated toward 10 s
    assert np.isnan(X[5, 0])    # 5 s after the last snapshot: stale, so unknown rather than guessed
    assert X[10, 0] == 9010


def test_sightline_counts_symmetric():
    r = make_round([(0, five(0, 0))], contacts=[(5, 'dam', 'a1', 'd1', 0, 0, 3000, 0), (6, 'dam', 'd1', 'a1', 3000, 0, 0, 0)])
    cnt = model.sightline_counts([r])
    assert cnt[int(pair_key(cell_id(0, 0), cell_id(3000, 0)))] >= 2


def test_sightlines_ignore_ability_damage_and_spawn_wallbangs():
    line = (0, 0, 9000, 9000)
    r = dict(contacts=[(30.0, 'dam', 'a', 'd', *line, 'vandal'),     # counts
                       (30.0, 'dam', 'a', 'd', *line, 'Fault Line'), # ability: over walls, skipped
                       (0.4, 'dam', 'a', 'd', *line, 'odin')])       # spawn wallbang, skipped
    cnt = model.sightline_counts([r])
    key = int(pair_key(int(cell_id(0, 0)), int(cell_id(9000, 9000))))
    assert cnt[key] == 2   # the single vandal line, counted once per blur direction at the centre cell


def test_scouting_layers_index_players_and_keep_only_operator_kills():
    from dryrun.pack import scouting
    r = dict(casts=[(3.2, 'p2', 'e1', 100.4, 200.6, 'trapwire', 'ABILITY_1', 0.5, -0.5),
                    (4.0, 'zz', 'e2', 0, 0, 'smoke', 'ABILITY_2', 0, 0),                 # not one of our players
                    (95.0, 'p1', 'e3', 0, 0, 'alarmbot', 'ABILITY_1', 0, 0)],            # beyond the window
             op={'p1': [1.0, 30.5], 'zz': [2.0, 3.0]}, end=60.0,
             contacts=[(12.0, 'kil', 'p1', 'x', 10, 20, 30, 40, 'operator'), (13.0, 'kil', 'p2', 'x', 0, 0, 0, 0, 'vandal')])
    s = scouting(r, ['p1', 'p2'], seconds=90)
    assert s['util'] == [[3.2, 1, 'trapwire', 100, 201, 0.5, -0.5]]
    assert s['op'] == [[0, 1.0, 60.0]]                     # bought at the buy, alive: held until the round ends
    assert s['opk'] == [[12.0, 0, 10, 20, 30, 40]]


def test_operator_window_runs_from_the_buy_to_death_or_round_end():
    from dryrun.pack import scouting
    base = dict(casts=[], end=70.0)
    died = dict(base, op={'p1': [0.2, 0.2]}, contacts=[(12.0, 'kil', 'x', 'p1', 0, 0, 0, 0, 'vandal')])
    alive = dict(base, op={'p1': [0.2, 0.2]}, contacts=[])
    picked_up = dict(base, op={'p1': [30.0, 41.0]}, contacts=[])      # first seen later: keep only what was seen
    assert scouting(died, ['p1'])['op'] == [[0, 0.2, 12.0]]
    assert scouting(alive, ['p1'])['op'] == [[0, 0.2, 70.0]]
    assert scouting(picked_up, ['p1'])['op'] == [[0, 30.0, 41.0]]
