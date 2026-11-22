import pickle

from dryrun import cli, feed


def test_extract_refreshes_legacy_changed_and_damaged_caches(tmp_path, monkeypatch):
    src = tmp_path / 'feed'
    dst = tmp_path / 'series.pkl'
    src.write_bytes(b'one')
    dst.write_bytes(pickle.dumps(['stale']))
    monkeypatch.setattr(feed, 'extract_rounds', lambda path: [path.read_bytes()])
    assert cli._extract_one((src, dst)) == 1
    assert cli._extract_one((src, dst)) == 0
    src.write_bytes(b'two')
    assert cli._extract_one((src, dst)) == 1
    dst.write_bytes(b'interrupted')
    assert cli._extract_one((src, dst)) == 1
    assert pickle.loads(dst.read_bytes()) == [b'two']


def test_duplicate_envelopes_and_invalid_sequences(tmp_path):
    import json
    import pytest
    import zstandard

    path = tmp_path / 'events_17_grid.jsonl.zst'
    envelope = dict(seriesId='17', sequenceNumber=1, occurredAt='2025-02-09T00:00:00Z', events=[])
    def write(*records):
        payload = '\n'.join(map(json.dumps, records)).encode()
        path.write_bytes(zstandard.ZstdCompressor().compress(payload))
    write(envelope, envelope)
    assert list(feed.envelopes(path)) == [envelope]
    write(envelope, dict(envelope, events=[{'type': 'other'}]))
    with pytest.raises(ValueError, match='line 2: conflicting'):
        list(feed.envelopes(path))
    write(dict(envelope, seriesId='wrong'))
    with pytest.raises(ValueError, match='line 1: seriesId'):
        list(feed.envelopes(path))


def test_dataset_fingerprint_tracks_only_inputs_used(tmp_path):
    for name in ('val/series.csv', 'meta/games.csv', 'meta/teams.csv'):
        file = tmp_path / name
        file.parent.mkdir(exist_ok=True)
        file.write_text(name)
    (tmp_path / 'selected.pkl').write_bytes(b'rounds')
    original = cli.dataset_digest(tmp_path, tmp_path, {'selected'})
    (tmp_path / 'other.pkl').write_bytes(b'unused')
    assert cli.dataset_digest(tmp_path, tmp_path, {'selected'}) == original
    (tmp_path / 'meta/games.csv').write_text('updated')
    assert cli.dataset_digest(tmp_path, tmp_path, {'selected'}) != original


def test_restarted_feed_keeps_only_the_last_transmission(tmp_path):
    import json
    import zstandard

    path = tmp_path / 'events_17_grid.jsonl.zst'
    def env(seq, day, kind):
        return dict(seriesId='17', sequenceNumber=seq, occurredAt=f'2025-02-{day:02d}T00:00:00Z', events=[{'type': kind}])
    records = [env(1, 9, 'grid-started-feed'), env(2, 9, 'aborted'), env(1, 11, 'grid-started-feed'), env(2, 11, 'played')]
    path.write_bytes(zstandard.ZstdCompressor().compress('\n'.join(map(json.dumps, records)).encode()))
    assert [e['events'][0]['type'] for e in feed.envelopes(path)] == ['grid-started-feed', 'played']


def test_operator_bought_in_the_buy_phase_is_recorded_at_round_start(tmp_path):
    import json
    import zstandard
    players = lambda op: [dict(id='p1', name='a', character={'name': 'chamber'}, loadoutValue=5000,
                               inventory={'items': [{'name': 'Operator'}] if op else []}, position={'x': 0, 'y': 0}),
                          dict(id='p2', name='b', character={'name': 'jett'}, loadoutValue=4000, inventory={'items': []}, position={'x': 9, 'y': 9})]
    game = lambda op: dict(id='g1', map={'name': 'lotus'}, segments=[{'teams': [{'id': 'A', 'side': 'defender'}, {'id': 'B', 'side': 'attacker'}]}],
                           teams=[dict(id='A', side='defender', players=players(op)[:1]), dict(id='B', side='attacker', players=players(op)[1:])])
    def env(seq, sec, typ, op=True, full=False):
        return dict(seriesId='17', sequenceNumber=seq, occurredAt=f'2025-02-09T00:00:{sec:02d}Z',
                    events=[dict(id=f'e{seq}', type=typ, includesFullState=full, seriesState=dict(games=[game(op)]), actor={}, target={})])
    records = [env(1, 0, 'grid-started-feed'), env(2, 1, 'round-ended-freezetime', full=True),
               env(3, 5, 'game-set-gameClock', op=False), env(4, 9, 'game-ended-round', op=False)]
    path = tmp_path / 'events_17_grid.jsonl.zst'
    path.write_bytes(zstandard.ZstdCompressor().compress('\n'.join(map(json.dumps, records)).encode()))
    rounds = feed.extract_rounds(path)
    assert rounds and rounds[0]['op'] == {'p1': [0.0, 0.0]}
