import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { evaluate, evidence, exposureBounds, Pack, routeAt, wilson } from './model';

const pack: Pack = JSON.parse(readFileSync(new URL('../public/packs/synthetic/synthetic_0.json', import.meta.url), 'utf8'));
const fixture = JSON.parse(readFileSync(new URL('./__fixtures__/parity.json', import.meta.url), 'utf8'));
const vis = new Set(pack.vis.pairs);

describe('exposure model', () => {
  it('matches the Python reference second by second (parity fixture)', () => {
    const res = evaluate(pack, vis, [fixture.route]);
    for (const e of fixture.expected) {
      const r = res[e.s];
      expect([r.s, r.exposed, r.safe, r.unknown]).toEqual([e.s, e.exposed, e.safe, e.unknown]);
    }
  });
  it('never counts unobserved defenders as safe and abstains when evidence is thin', () => {
    const res = evaluate(pack, vis, [fixture.route]);
    const quiet = res.filter(r => r.unknown > 0);
    expect(quiet.length).toBeGreaterThan(0);
    for (const r of res) if (r.exposed + r.safe < 8) expect(r.abstain).toBe(true);
  });
  it('labels evidence rounds as supporting, contradicting or unclear', () => {
    const res = evaluate(pack, vis, [fixture.route]);
    const ev = evidence(pack, res);
    expect(ev.length).toBe(pack.history.length);
    for (const e of ev) if (e.kind === 'contradicts') expect(e.unknownSec).toBe(0);
  });
  it('wilson interval and route interpolation', () => {
    const [lo, hi] = wilson(16, 26);
    expect(lo).toBeCloseTo(0.426, 2); expect(hi).toBeCloseTo(0.776, 2);
    expect(routeAt([{ x: 0, y: 0, t: 0 }, { x: 100, y: 0, t: 10 }], 5)).toEqual([50, 0]);
    expect(routeAt([{ x: 0, y: 0, t: 0 }, { x: 100, y: 0, t: 10 }], 11)).toBeNull();
  });
});

it('bounds exposure across unresolved eligible rounds', () => {
  expect(exposureBounds({exposed: 3, safe: 1, unknown: 6})).toEqual({low: 0.3, high: 0.9, total: 10});
  expect(exposureBounds({exposed: 0, safe: 0, unknown: 0})).toBeNull();
});
