import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HistRound, Pack } from './model';
import { BUCKETS, kindOf, opProfile, tendencyCheck, utilitySpots } from './scout';

const pack: Pack = JSON.parse(readFileSync(new URL('../public/packs/synthetic/synthetic_0.json', import.meta.url), 'utf8'));
const S = 90, NONE = -1e9;
function round(opts: Partial<HistRound> & { at?: [number, number] }): HistRound {
  const [x, y] = opts.at ?? [0, 0];
  return {
    id: 'r', series: 's', round: 1, date: '2026-01-01', patch: '1', event: 'e', vs: 'v', until: 60, contact: null, won: false, plant: null,
    defenders: [{ agent: 'Chamber', role: 'sentinel', name: 'CHAROD' }, { agent: 'Cypher', role: 'sentinel', name: 'Zoue' }],
    x: Array.from({ length: S }, () => [x, NONE]), y: Array.from({ length: S }, () => [y, NONE]), obs: Array(S).fill(1),
    ...opts,
  };
}

describe('scouting', () => {
  it('counts Operator rounds, holders and observed positions inside a time bucket', () => {
    const rounds = [round({ op: [[0, 0, 30]], opk: [[12, 0, 0, 0, 100, 100]] }), round({}), round({ op: [[0, 25, 50]] })];
    const p = opProfile(rounds, BUCKETS[0]);
    expect([p.total, p.withOp, p.kills]).toEqual([3, 2, 1]);
    expect(p.holders).toEqual([{ name: 'CHAROD', agent: 'Chamber', rounds: 2 }]);
    expect(p.roundsSeen).toBe(1);                     // the second holder only appears after 0:20
    expect(p.positions.every(q => q.s < 20)).toBe(true);
  });

  it('groups placed utility into spots and counts distinct rounds, not casts', () => {
    const rounds = [
      round({ util: [[3, 1, 'trapwire', 1000, 1000, 0, 1], [4, 1, 'trapwire', 1100, 1050, 0, 1]] }),
      round({ util: [[5, 1, 'trapwire', 1050, 1020, 0, 1], [6, 1, 'dark-cover', 1000, 1000, 0, 1]] }),
      round({ util: [[30, 1, 'trapwire', 1000, 1000, 0, 1]] }),
    ];
    const spots = utilitySpots(rounds, new Set(['trap']), BUCKETS[0]);
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ ability: 'trapwire', kind: 'trap', casts: 3, who: 'Zoue (Cypher)' });
    expect(spots[0].rounds).toEqual([0, 1]);
  });

  it('flags a plan that crosses an Operator holder or walks over a placed trap', () => {
    const rounds = [round({ at: [5000, 5000], op: [[0, 0, 60]], util: [[2, 1, 'trapwire', 2000, 0, 0, 1]] }), round({ at: [5000, 5000] })];
    const near = [{ x: 4600, y: 5000, t: 0 }, { x: 4600, y: 5000, t: 30 }];
    const overTrap = [{ x: 0, y: 0, t: 0 }, { x: 4000, y: 0, t: 20 }];
    const a = tendencyCheck(pack, new Set(), [near], rounds);
    expect(a.op).toMatchObject({ hit: 1, of: 1, firstMedian: 0 });
    expect(a.trap.hit).toBe(0);
    const b = tendencyCheck(pack, new Set(), [overTrap], rounds);
    expect(b.op.hit).toBe(0);
    expect(b.trap).toMatchObject({ hit: 1, of: 2, abilities: [['trapwire', 1]] });
  });

  it('classifies synthetic and real ability names', () => {
    expect(['tripline', 'trapwire', 'spycam', 'dark-cover', 'recon-bolt'].map(kindOf)).toEqual(['trap', 'trap', 'watch', 'smoke', 'recon']);
  });

  it('works on the synthetic pack', () => {
    const p = opProfile(pack.history, BUCKETS[0]);
    expect(p.withOp).toBeGreaterThan(0);
    expect(utilitySpots(pack.history, new Set(['trap', 'watch']), BUCKETS[0]).length).toBeGreaterThan(0);
  });
});
