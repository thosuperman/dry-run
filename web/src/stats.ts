// Statistics over per-round outcomes. Every number here is a historical frequency with its uncertainty.
import type { HistRound, SecondResult } from './model';

/** Per historical round: when the route was first exposed, or when that round stopped being informative. */
export interface RoundOutcome { index: number; caughtAt: number | null; censoredAt: number | null }

/** caughtAt = first exposed second. If an unobserved second (or the round's own first contact) comes first,
 *  the round is censored there: we cannot say the route stayed clear, so it leaves the risk set. */
export function outcomes(results: SecondResult[], nRounds: number): RoundOutcome[] {
  const out: RoundOutcome[] = [];
  for (let i = 0; i < nRounds; i++) {
    let caughtAt: number | null = null, censoredAt: number | null = null;
    for (const r of results) {
      const pr = r.perRound[i];
      if (!pr || pr.status === null) { censoredAt = r.s; break; }      // round already in contact / over
      if (pr.status === 1) { caughtAt = r.s; break; }
      if (pr.status === -1) { censoredAt = r.s; break; }               // unobserved: stop, never assume safe
    }
    if (caughtAt === null && censoredAt === null && results.length) censoredAt = results[results.length - 1].s + 1;
    out.push({ index: i, caughtAt, censoredAt });
  }
  return out;
}

export interface CurvePoint { s: number; caught: number; lo: number; hi: number; atRisk: number }
/** Kaplan-Meier estimate of P(route caught by s) with a log-log 95% interval (Greenwood). */
export function caughtCurve(outs: RoundOutcome[], until: number): CurvePoint[] {
  let surv = 1, varSum = 0; const pts: CurvePoint[] = [];
  for (let s = 0; s <= until; s++) {
    const atRisk = outs.filter(o => (o.caughtAt ?? Infinity) >= s && (o.censoredAt ?? Infinity) > s).length;
    const d = outs.filter(o => o.caughtAt === s).length;
    if (atRisk > 0 && d > 0) { surv *= 1 - d / atRisk; if (atRisk > d) varSum += d / (atRisk * (atRisk - d)); }
    let lo = 1 - surv, hi = 1 - surv;
    if (surv > 0 && surv < 1 && varSum > 0) {
      const se = Math.sqrt(varSum) / Math.abs(Math.log(surv)), z = 1.96;
      const a = Math.pow(surv, Math.exp(z * se)), b = Math.pow(surv, Math.exp(-z * se));
      lo = 1 - b; hi = 1 - a;
    }
    pts.push({ s, caught: 1 - surv, lo, hi, atRisk });
  }
  return pts;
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
  rounds: { index: number; a: 'caught' | 'clear'; b: 'caught' | 'clear'; aAt: number | null; bAt: number | null }[];
}
/** Paired comparison on the same historical rounds: is each plan caught by the shared horizon?
 *  Only rounds observed for BOTH plans up to the horizon (or caught earlier) are compared; the rest are excluded. */
export function compare(a: RoundOutcome[], b: RoundOutcome[], horizon: number, minPairs = 10): Comparison {
  const status = (o: RoundOutcome) => o.caughtAt !== null && o.caughtAt <= horizon ? 'caught' : (o.censoredAt ?? Infinity) > horizon ? 'clear' : null;
  const rounds: Comparison['rounds'] = []; let excluded = 0;
  a.forEach((oa, i) => {
    const sa = status(oa), sb = status(b[i]);
    if (!sa || !sb) { excluded++; return; }
    rounds.push({ index: oa.index, a: sa, b: sb, aAt: oa.caughtAt, bAt: b[i].caughtAt });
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
