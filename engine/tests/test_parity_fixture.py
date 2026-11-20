"""Writes/validates the TS<->Python parity fixture from the SYNTHETIC pack (safe to commit)."""
import json
from pathlib import Path
import numpy as np
from dryrun import model

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'web/public/packs/synthetic/synthetic_0.json'
FIX = ROOT / 'web/src/__fixtures__/parity.json'
ROUTE = [dict(x=6300, y=900, t=0), dict(x=2100, y=1500, t=8), dict(x=2100, y=6000, t=17), dict(x=2400, y=7500, t=22)]


def route_at(s):
    for a, b in zip(ROUTE, ROUTE[1:]):
        if s <= b['t']:
            f = (s - a['t']) / (b['t'] - a['t']); return a['x'] + (b['x'] - a['x']) * f, a['y'] + (b['y'] - a['y']) * f
    return None


def test_parity_fixture():
    pack = json.loads(PACK.read_text())
    vis = np.array(sorted(pack['vis']['pairs']), dtype=np.int64)
    hist = []
    for h in pack['history']:
        X = np.array(h['x'], float); Y = np.array(h['y'], float)
        O = np.array([[(m >> k) & 1 for k in range(5)] for m in h['obs']], bool)
        X[X < -1e8] = np.nan; Y[Y < -1e8] = np.nan
        hist.append(dict(X=X, Y=Y, O=O, until=h['until'], contact=h['contact']))
    rows = []
    for s in range(0, 23):
        x, y = route_at(s)
        st, _ = model.exposure(np.array([x]), np.array([y]), hist, vis, s)
        rows.append(dict(s=s, exposed=int(np.nansum(st == 1)), safe=int(np.nansum(st == 0)), unknown=int(np.nansum(st == -1))))
    FIX.parent.mkdir(parents=True, exist_ok=True)
    FIX.write_text(json.dumps(dict(route=ROUTE, expected=rows), indent=1))
    assert sum(r['exposed'] for r in rows) > 0 and sum(r['unknown'] for r in rows) > 0
