// Statistics over per-round outcomes. Every number here is a historical frequency with its uncertainty.
import type { HistRound, SecondResult } from './model';

/** Per historical round: first exposure seen at a moment when EVERY defender was observed, and how many such
 *  moments the round has up to the horizon. Observation depends on the round and the second, never on the plan,
 *  so two plans judged this way face exactly the same blind spots: missing data favours neither. */
export interface RoundOutcome { index: number; caughtAt: number | null; observed: number }
const fullMask = (h: HistRound) => (1 << h.defenders.length) - 1;
export function observedOutcomes(results: SecondResult[], rounds: HistRound[], horizon: number): RoundOutcome[] {
  return rounds.map((h, i) => {
    let caughtAt: number | null = null, observed = 0;
    for (const r of results) {
      if (r.s > horizon) break;
      const pr = r.perRound[i]; if (!pr || pr.status === null) break;          // round already in its own fight
      if (h.obs[r.s] !== fullMask(h)) continue;                                // a defender unobserved: no verdict here
      observed++;
      if (pr.status === 1 && caughtAt === null) caughtAt = r.s;
    }
    return { index: i, caughtAt, observed };
  });
}

/** Two-sided exact McNemar test on discordant rounds (b: only A caught, c: only B caught). */
export function mcnemar(b: number, c: number): number {
  const n = b + c; if (n === 0) return 1;
  const k = Math.min(b, c); let p = 0;
  for (let i = 0; i <= k; i++) p += binom(n, i) * Math.pow(0.5, n);
  return Math.min(1, 2 * p);
}
function binom(n: number, k: number) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }

export interface Comparison {
  horizon: number; both: number; onlyA: number; onlyB: number; neither: number; excluded: number;
  pValue: number; verdict: 'A safer' | 'B safer' | 'no detectable difference' | 'not enough shared evidence';
  rounds: { index: number; a: 'caught' | 'clear'; b: 'caught' | 'clear'; aAt: number | null; bAt: number | null; observed: number }[];
}
/** Paired comparison on the same rounds and the same fully observed moments up to a single pre-set horizon.
 *  Rounds with fewer than minObserved such moments are excluded (identical for both plans). */
export function compare(a: RoundOutcome[], b: RoundOutcome[], horizon: number, minPairs = 10, minObserved = 3): Comparison {
  const rounds: Comparison['rounds'] = []; let excluded = 0;
  a.forEach((oa, i) => {
    const ob = b[i];
    if (Math.min(oa.observed, ob.observed) < minObserved) { excluded++; return; }
    rounds.push({ index: oa.index, a: oa.caughtAt !== null ? 'caught' : 'clear', b: ob.caughtAt !== null ? 'caught' : 'clear', aAt: oa.caughtAt, bAt: ob.caughtAt, observed: Math.min(oa.observed, ob.observed) });
  });
  const both = rounds.filter(r => r.a === 'caught' && r.b === 'caught').length;
  const onlyA = rounds.filter(r => r.a === 'caught' && r.b === 'clear').length;
  const onlyB = rounds.filter(r => r.a === 'clear' && r.b === 'caught').length;
  const neither = rounds.length - both - onlyA - onlyB;
  const pValue = mcnemar(onlyA, onlyB);
  const verdict = rounds.length < minPairs ? 'not enough shared evidence' : pValue >= 0.05 ? 'no detectable difference' : onlyA > onlyB ? 'B safer' : 'A safer';
  return { horizon, both, onlyA, onlyB, neither, excluded, pValue, verdict, rounds };
}

/** Evidence freshness: rounds before a patch whose mechanical change is recorded for this pack. */
export function staleRounds(hist: HistRound[], patch: string) {
  const v = (p: string) => p.split('.').map(Number);
  const lt = (a: string, b: string) => { const x = v(a), y = v(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0); } return false; };
  return hist.map((h, i) => (h.patch && lt(h.patch.replace(/^S/, ''), patch.replace(/^S/, '')) ? i : -1)).filter(i => i >= 0);
}
