"""Audit a fixed 50:50 probability blend on existing v3 predictions, without refitting."""
import pickle
import sys
from time import perf_counter

import numpy as np


def audit(results, fold):
    groups = [group for (name, _), group in results.items() if name == fold]
    labels = np.concatenate([g['y'] for g in groups])
    series = [r['sid'] for g in groups for r in g['rows']]
    ids, index = np.unique(series, return_inverse=True)
    model, baseline = (np.concatenate([g['preds'][key] for g in groups]) for key in ('M', 'B1'))
    losses = []
    for name, prob in [('v3', model), ('timing', baseline), ('half blend', (model + baseline) / 2)]:
        p = np.clip(prob, 1e-6, 1 - 1e-6)
        loss = -(labels * np.log(p) + (1 - labels) * np.log1p(-p))
        losses.append(loss)
        print(f'{fold} {name}: n={len(p)} series={len(ids)} logloss={loss.mean():.6f} '
              f'Brier={np.mean((p-labels)**2):.6f} observed={labels.mean():.5f} predicted={p.mean():.5f}')
    rows = [r for group in groups for r in group['rows']]
    effective = np.array([r['n_eff'] for r in rows])
    width = np.array([r['unk'] for r in rows])
    qualified = effective >= 8
    print('seconds passing read threshold', qualified.sum(), 'of', len(rows),
          'zero classifiable', (effective == 0).sum(),
          'median and p90 unresolved share', np.quantile(width[qualified], [.5, .9]))
    print('logloss gain on threshold-qualified seconds',
          1 - losses[0][qualified].mean() / losses[1][qualified].mean())
    counts = np.bincount(index)
    delta = np.bincount(index, weights=losses[2] - losses[0])
    draws = np.random.default_rng(71).integers(len(ids), size=(2000, len(ids)))
    ci = np.quantile(delta[draws].sum(axis=1) / counts[draws].sum(axis=1), [.025, .975])
    print('blend minus v3 paired series bootstrap 95% interval', ci)


if __name__ == '__main__':
    start = perf_counter()
    with open(sys.argv[1], 'rb') as source:
        results = pickle.load(source)
    for fold in ('F1', 'F2'):
        audit(results, fold)
    print(f'elapsed seconds including input: {perf_counter()-start:.2f}')
