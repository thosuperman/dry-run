import { describe, expect, it } from 'vitest';
import { compare, mcnemar, observedOutcomes, RoundOutcome, staleRounds } from './stats';
import type { HistRound, SecondResult } from './model';

const sec = (s: number, statuses: (1 | 0 | -1 | null)[]): SecondResult => ({
  s, x: 0, y: 0, exposed: 0, safe: 0, unknown: 0, unusable: 0, share: null, lo: null, hi: null, hazard: null, cumulative: null,
  abstain: false, weak: false, perRound: statuses.map(st => ({ status: st, who: st === 1 ? 0 : -1 })),
});
const round = (obs: number[]) => ({ defenders: [{}, {}], obs } as unknown as HistRound);

describe('stats', () => {
  it('only judges moments where every defender is observed', () => {
    const rounds = [round([3, 1, 3]), round([3, 3, 3])];             // round 0: a defender unobserved at 1 s
    const res = [sec(0, [0, 0]), sec(1, [1, 1]), sec(2, [0, 0])];
    const o = observedOutcomes(res, rounds, 2);
    expect(o[0]).toEqual({ index: 0, caughtAt: null, observed: 2 });   // exposure at 1 s is not a verdict
    expect(o[1]).toEqual({ index: 1, caughtAt: 1, observed: 3 });
  });
  it('stops at the round\'s own first fight', () => {
    const o = observedOutcomes([sec(0, [0]), sec(1, [null]), sec(2, [1])], [round([3, 3, 3])], 2);
    expect(o[0]).toEqual({ index: 0, caughtAt: null, observed: 1 });
  });
  it('exact McNemar', () => {
    expect(mcnemar(0, 0)).toBe(1);
    expect(mcnemar(10, 0)).toBeCloseTo(2 * Math.pow(0.5, 10));
    expect(mcnemar(5, 5)).toBe(1);
  });
  it('paired comparison excludes thinly observed rounds and abstains on small samples', () => {
    const A: RoundOutcome[] = [], B: RoundOutcome[] = [];
    for (let i = 0; i < 20; i++) { A.push({ index: i, caughtAt: i < 14 ? 5 : null, observed: 10 }); B.push({ index: i, caughtAt: i < 3 ? 8 : null, observed: 10 }); }
    A.push({ index: 20, caughtAt: null, observed: 1 }); B.push({ index: 20, caughtAt: 4, observed: 1 });
    const c = compare(A, B, 20);
    expect(c.excluded).toBe(1); expect(c.onlyA).toBe(11); expect(c.onlyB).toBe(0); expect(c.verdict).toBe('B safer');
    expect(compare(A.slice(0, 5), B.slice(0, 5), 20).verdict).toBe('not enough shared evidence');
  });
  it('flags rounds from before a recorded patch', () => {
    const h = [{ patch: '11.07' }, { patch: '11.09' }, { patch: '10.11' }, { patch: '' }] as never;
    expect(staleRounds(h, '11.08')).toEqual([0, 2]);
  });
});
