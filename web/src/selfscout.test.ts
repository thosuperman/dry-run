import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Pack } from './model';
import { roundToPlan, scoutOwn } from './selfscout';
import { timed } from './plan';

const pack: Pack = JSON.parse(readFileSync(new URL('../public/packs/synthetic/synthetic_0.json', import.meta.url), 'utf8'));
const vis = new Set(pack.vis.pairs);

describe('self-scout', () => {
  it('never judges a round against its own series', () => {
    const o = pack.own!.rounds[0];
    const trap = { ...pack, history: [...pack.history, { ...pack.history[0], series: o.series }] };
    expect(scoutOwn(trap, vis, o).historyUsed).toBe(pack.history.length);
  });
  it('stops at the real first fight and classifies the contact', () => {
    for (const o of pack.own!.rounds.slice(0, 10)) {
      const r = scoutOwn(pack, vis, o);
      expect(r.results.length).toBeLessThanOrEqual(Math.floor(o.contact ?? 40) + 1);
      if (r.flag !== null) expect(r.flag).toBeLessThanOrEqual(Math.floor(o.contact ?? 40));
      expect(['expected', 'surprise', 'unknown']).toContain(r.contactKind);
    }
  });
  it('abstains when the opponent history is too small', () => {
    const tiny = { ...pack, history: pack.history.slice(0, 5) };
    const r = scoutOwn(tiny, vis, pack.own!.rounds[0]);
    expect(r.results).toEqual([]); expect(r.flag).toBeNull();
  });
  it('turns a recorded round into an editable plan that keeps the real timing', () => {
    const o = pack.own!.rounds.find(r => r.style === 'B slow')!;
    const plan = roundToPlan(o, 'test');
    expect(plan.routes.length).toBeGreaterThanOrEqual(2);
    for (const r of plan.routes) {
      const t = timed(r);
      expect(t[0].t).toBeGreaterThanOrEqual(0);
      expect(t.at(-1)!.t).toBeLessThanOrEqual(Math.floor((o.contact ?? 45) + 3) + 3.5);   // timing preserved within a waypoint step
    }
  });
});
