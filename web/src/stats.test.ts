import { describe, expect, it } from 'vitest';
import { caughtCurve, compare, mcnemar, outcomes, RoundOutcome, staleRounds } from './stats';
import type { SecondResult } from './model';

const sec = (s: number, statuses: (1 | 0 | -1 | null)[]): SecondResult => ({
  s, x: 0, y: 0, exposed: 0, safe: 0, unknown: 0, unusable: 0, share: null, lo: null, hi: null, hazard: null, cumulative: null,
  abstain: false, perRound: statuses.map(st => ({ status: st, who: st === 1 ? 0 : -1 })),
});

describe('stats', () => {
  it('censors at an unobserved second instead of counting the round as clear', () => {
    const res = [sec(0, [0, 0, 0]), sec(1, [1, -1, 0]), sec(2, [1, 1, 0])];
    const o = outcomes(res, 3);
    expect(o[0]).toEqual({ index: 0, caughtAt: 1, censoredAt: null });
    expect(o[1]).toEqual({ index: 1, caughtAt: null, censoredAt: 1 });   // unknown at 1 s, exposure at 2 s is not used
    expect(o[2]).toEqual({ index: 2, caughtAt: null, censoredAt: 3 });
  });
  it('Kaplan-Meier: censored rounds leave the risk set', () => {
    const outs: RoundOutcome[] = [{ index: 0, caughtAt: 1, censoredAt: null }, { index: 1, caughtAt: null, censoredAt: 1 },
      { index: 2, caughtAt: 2, censoredAt: null }, { index: 3, caughtAt: null, censoredAt: 5 }];
    const c = caughtCurve(outs, 3);
    // censoredAt = first UNOBSERVED second, so that round is already out of the risk set at that second
    expect(c[1].caught).toBeCloseTo(1 / 3);                   // 1 caught of 3 observed at 1 s
    expect(c[2].caught).toBeCloseTo(1 - (2 / 3) * (1 / 2));   // then 1 of 2 at risk
    expect(c[2].lo).toBeLessThanOrEqual(c[2].caught); expect(c[2].hi).toBeGreaterThanOrEqual(c[2].caught);
  });
  it('exact McNemar', () => {
    expect(mcnemar(0, 0)).toBe(1);
    expect(mcnemar(10, 0)).toBeCloseTo(2 * Math.pow(0.5, 10));
    expect(mcnemar(5, 5)).toBe(1);
  });
  it('paired comparison excludes rounds unobserved for either plan and abstains on small samples', () => {
    const A: RoundOutcome[] = [], B: RoundOutcome[] = [];
    for (let i = 0; i < 20; i++) { A.push({ index: i, caughtAt: i < 14 ? 5 : null, censoredAt: i < 14 ? null : 30 }); B.push({ index: i, caughtAt: i < 3 ? 8 : null, censoredAt: i < 3 ? null : 30 }); }
    A.push({ index: 20, caughtAt: null, censoredAt: 2 }); B.push({ index: 20, caughtAt: 4, censoredAt: null });
    const c = compare(A, B, 20);
    expect(c.excluded).toBe(1); expect(c.onlyA).toBe(11); expect(c.onlyB).toBe(0); expect(c.verdict).toBe('B safer');
    expect(compare(A.slice(0, 5), B.slice(0, 5), 20).verdict).toBe('not enough shared evidence');
  });
  it('flags rounds from before a recorded patch', () => {
    const h = [{ patch: '11.07' }, { patch: '11.09' }, { patch: '10.11' }, { patch: '' }] as never;
    expect(staleRounds(h, '11.08')).toEqual([0, 2]);
  });
});
