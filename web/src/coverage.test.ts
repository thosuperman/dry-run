import { describe, expect, it } from 'vitest';
import { evaluatePoints, evidence, HistRound, Pack } from './model';
import { compare, observedOutcomes } from './stats';
import { briefSummary, compareOutcome, kindLabel, noExposureLine, NO_EXPOSURE, TAB_NOTES, unclearLine } from './labels';

// Synthetic regression: a five-second route where the historical round is fully observed and unexposed for one second,
// then stops contributing. The outcome must be reported as "no exposure in observed moments" with that coverage,
// never as the whole opening being clear.
const FAR = 20000;                                  // 200 m from the route: no proximity, and the empty sightline graph adds none
const round = (until: number): HistRound => ({
  id: 'r', series: 's', round: 1, date: '2026-01-01', patch: '1.0', event: 'e', vs: 'v', until, contact: null, won: true, plant: null,
  defenders: [{ agent: 'A', role: 'r' }, { agent: 'B', role: 'r' }] as HistRound['defenders'],
  x: Array.from({ length: 10 }, () => [FAR, FAR]), y: Array.from({ length: 10 }, () => [FAR, FAR]),
  obs: Array.from({ length: 10 }, () => 0b11),
});
const pack = (rounds: HistRound[]) => ({ history: rounds, seconds: 10, calib: { w: null, synthetic: true }, hopp: Array(10).fill(0.1) }) as unknown as Pack;
const route: [number, number][][] = Array.from({ length: 5 }, () => [[0, 0]]);   // seconds 0..4

describe('coverage wording', () => {
  it('one observed unexposed second plus four unavailable seconds is not "clear"', () => {
    const rounds = [round(1)];
    const res = evaluatePoints(pack(rounds), new Set(), route, undefined, rounds);
    const [e] = evidence(pack(rounds), res, rounds);
    expect(e.kind).toBe('contradicts');                                         // classification unchanged
    expect([e.safeSec, e.endedSec, e.routeSec, e.unknownSec]).toEqual([1, 4, 5, 0]);
    const line = noExposureLine(e.safeSec, e.routeSec, e.endedSec, '0:01');
    expect(line).toContain(NO_EXPOSURE);
    expect(line).toContain('1 of 5 route seconds');
    expect(line).toContain('the other 4 s');
    const everything = [line, kindLabel('contradicts'), briefSummary(0, 1, 0), compareOutcome(false, 1)].join(' ');
    expect(everything).not.toMatch(/\bclear\b|\bclean\b|stayed/i);
    expect(TAB_NOTES.contradicts).toContain('not a claim that the whole opening was clear');
    expect(briefSummary(0, 1, 0)).toContain('not a claim about the whole opening');
  });

  it('a fully observed round reports its seconds, and an unobserved one stays unclear', () => {
    const rounds = [round(10)];
    const res = evaluatePoints(pack(rounds), new Set(), route, undefined, rounds);
    const [e] = evidence(pack(rounds), res, rounds);
    expect([e.kind, e.safeSec, e.endedSec, e.routeSec]).toEqual(['contradicts', 5, 0, 5]);
    expect(noExposureLine(5, 5, 0, '0:10')).not.toContain('the other');
    const hole = round(10); hole.obs[2] = 0b01;
    const r2 = evaluatePoints(pack([hole]), new Set(), route, undefined, [hole]);
    const [u] = evidence(pack([hole]), r2, [hole]);
    expect(u.kind).toBe('unclear');
    expect(unclearLine(u.unknownSec, u.safeSec, u.routeSec)).toBe('1 of 5 route seconds with a defender unobserved · 4 fully observed, none exposed');
  });

  it('compare carries the observed-moment count and excludes rounds with fewer than three', () => {
    const rounds = [round(1), ...Array.from({ length: 11 }, () => round(10))];
    const res = evaluatePoints(pack(rounds), new Set(), route, undefined, rounds);
    const o = observedOutcomes(res, rounds, 4);
    expect(o[0].observed).toBe(1);
    const c = compare(o, o, 4);
    expect(c.excluded).toBe(1);                       // the one-second round is left out, identically for both plans
    expect(c.rounds.every(r => r.observed === 5)).toBe(true);
    expect(compareOutcome(false, 5)).toBe('no exposure in 5 observed moments');
  });
});
