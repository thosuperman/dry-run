// Opponent scouting from a pack's defensive rounds: Operator profile, utility spots and a tendency check of a
// drawn plan. Every number is a count of rounds out of the rounds in view, so it can be traced back to evidence.
import { cellId, HistRound, Pack, pairKey, R_NEAR, routeAt, Waypoint } from './model';

export type Kind = 'trap' | 'watch' | 'smoke' | 'recon' | 'flash' | 'other';
/** What a cast is for. Placeables (traps and watchers) are the utility the Cloud9 brief asks to prioritise. */
export const ABILITY_KIND: Record<string, Kind> = {
  // traps and tripwires that stay where they are placed
  trapwire: 'trap', alarmbot: 'trap', nanoswarm: 'trap', trademark: 'trap', 'sonic-sensor': 'trap', razorvine: 'trap',
  'gravnet': 'trap', tripline: 'trap', sensor: 'trap',
  // cameras and turrets that watch an area
  spycam: 'watch', turret: 'watch',
  // smokes and walls
  'dark-cover': 'smoke', 'sky-smoke': 'smoke', cloudburst: 'smoke', 'cyber-cage': 'smoke', 'poison-cloud': 'smoke',
  'toxic-screen': 'smoke', ruse: 'smoke', 'cove': 'smoke', 'high-tide': 'smoke', 'barrier-orb': 'smoke', 'shear': 'smoke',
  'barrier-mesh': 'smoke', 'veil-smoke': 'smoke', 'cove-orb': 'smoke',
  // information
  'recon-bolt': 'recon', 'owl-drone': 'recon', haunt: 'recon', 'stealth-drone': 'recon', 'prowler': 'recon', seize: 'recon',
  'guiding-light': 'recon', 'scout-dart': 'recon', 'fault-line': 'recon',
  // flashes and blinds
  flashpoint: 'flash', blindside: 'flash', paranoia: 'flash', 'curveball': 'flash', 'flash-drive': 'flash', 'arc-rose': 'flash',
  'hot-hands': 'other', 'blaze': 'smoke',
};
export const KIND_LABEL: Record<Kind, string> = { trap: 'Traps', watch: 'Cameras & turrets', smoke: 'Smokes & walls', recon: 'Recon', flash: 'Flashes', other: 'Other' };
export const kindOf = (ability: string): Kind => ABILITY_KIND[ability] ?? 'other';
export const label = (ability: string) => ability.split('-').map(w => w[0]?.toUpperCase() + w.slice(1)).join(' ');

export interface Bucket { from: number; to: number; name: string }
export const BUCKETS: Bucket[] = [{ from: 0, to: 20, name: '0–20 s' }, { from: 20, to: 40, name: '20–40 s' }, { from: 40, to: 90, name: '40 s+' }];

export interface Holder { name: string; agent: string; rounds: number }
export interface OpProfile {
  total: number; withOp: number; holders: Holder[]; kills: number;
  /** Observed positions of Operator holders inside the bucket, one entry per (round, second). */
  positions: { x: number; y: number; round: number; s: number }[];
  /** Rounds in which an Operator holder was observed inside the bucket. */
  roundsSeen: number;
}

export function opProfile(rounds: HistRound[], bucket: Bucket): OpProfile {
  const holders = new Map<string, Holder>(), positions: OpProfile['positions'] = [];
  let withOp = 0, kills = 0, roundsSeen = 0;
  rounds.forEach((h, i) => {
    const op = h.op ?? [];
    if (op.length) withOp++;
    kills += (h.opk ?? []).length;
    let seen = false;
    for (const [k, first, last] of op) {
      const d = h.defenders[k], key = `${d?.name ?? ''}|${d?.agent ?? ''}`;
      const cur = holders.get(key) ?? { name: d?.name || `Player ${k + 1}`, agent: d?.agent ?? '', rounds: 0 };
      cur.rounds++; holders.set(key, cur);
      const lo = Math.max(bucket.from, Math.ceil(first)), hi = Math.min(bucket.to - 1, Math.floor(last), Math.floor(h.until));
      for (let s = lo; s <= hi; s++) {
        if (!((h.obs[s] >> k) & 1) || h.x[s][k] < -1e8) continue;
        positions.push({ x: h.x[s][k], y: h.y[s][k], round: i, s }); seen = true;
      }
    }
    if (seen) roundsSeen++;
  });
  return { total: rounds.length, withOp, holders: [...holders.values()].sort((a, b) => b.rounds - a.rounds), kills, positions, roundsSeen };
}

export interface Spot { ability: string; kind: Kind; x: number; y: number; rounds: number[]; casts: number; who: string; medianT: number }

/** Casts of the selected kinds inside the bucket, grouped into spots about 5 m across. `rounds` lists distinct rounds. */
export function utilitySpots(rounds: HistRound[], kinds: Set<Kind>, bucket: Bucket, grid = 500): Spot[] {
  const cells = new Map<string, { ability: string; xs: number[]; ys: number[]; ts: number[]; rounds: Set<number>; who: Map<string, number> }>();
  rounds.forEach((h, i) => {
    for (const [t, k, ability, x, y] of h.util ?? []) {
      if (t < bucket.from || t >= bucket.to || !kinds.has(kindOf(ability))) continue;
      const key = `${ability}|${Math.floor(x / grid)}|${Math.floor(y / grid)}`;
      const c = cells.get(key) ?? { ability, xs: [], ys: [], ts: [], rounds: new Set<number>(), who: new Map<string, number>() };
      c.xs.push(x); c.ys.push(y); c.ts.push(t); c.rounds.add(i);
      const d = h.defenders[k]; const w = d ? `${d.name || 'Player ' + (k + 1)}${d.agent ? ` (${d.agent})` : ''}` : '';
      c.who.set(w, (c.who.get(w) ?? 0) + 1); cells.set(key, c);
    }
  });
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return [...cells.values()].map(c => ({
    ability: c.ability, kind: kindOf(c.ability), x: mean(c.xs), y: mean(c.ys), rounds: [...c.rounds], casts: c.xs.length,
    who: [...c.who.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '', medianT: [...c.ts].sort((a, b) => a - b)[c.ts.length >> 1],
  })).sort((a, b) => b.rounds.length - a.rounds.length || b.casts - a.casts);
}

export interface Tendency {
  /** Rounds where the plan crossed an Operator holder's established line or came within 8 m of one, of rounds with an Operator. */
  op: { hit: number; of: number; firstMedian: number | null; rounds: number[] };
  /** Rounds where the plan passed within `trapRadius` of a trap or camera they had already placed, of all rounds. */
  trap: { hit: number; of: number; abilities: [string, number][]; rounds: number[] };
}

export function tendencyCheck(pack: Pack, vis: Set<number>, routes: Waypoint[][], rounds: HistRound[], trapRadius = 500): Tendency {
  const opHits: number[] = [], opFirst: number[] = [], trapHits: number[] = [], abilities = new Map<string, number>();
  let opRounds = 0;
  const S = pack.seconds;
  const pos: ([number, number] | null)[][] = routes.map(r => Array.from({ length: S }, (_, s) => routeAt(r, s)));
  rounds.forEach((h, i) => {
    const end = Math.min(S - 1, Math.floor(h.until));
    if ((h.op ?? []).length) {
      opRounds++;
      let first: number | null = null;
      for (let s = 0; s <= end && first === null; s++) {
        for (const [k, a, b] of h.op ?? []) {
          if (s < a || s > b || !((h.obs[s] >> k) & 1) || h.x[s][k] < -1e8) continue;
          const dx = h.x[s][k], dy = h.y[s][k], dc = cellId(dx, dy);
          if (pos.some(r => { const p = r[s]; return p && (Math.hypot(p[0] - dx, p[1] - dy) <= R_NEAR || vis.has(pairKey(dc, cellId(p[0], p[1])))); })) { first = s; break; }
        }
      }
      if (first !== null) { opHits.push(i); opFirst.push(first); }
    }
    const placed = (h.util ?? []).filter(([t, , ab]) => { const kd = kindOf(ab); return (kd === 'trap' || kd === 'watch') && t <= end; });
    const hit = placed.find(([t, , , x, y]) => pos.some(r => r.some((p, s) => p && s >= t && s <= end && Math.hypot(p[0] - x, p[1] - y) <= trapRadius)));
    if (hit) { trapHits.push(i); abilities.set(hit[2], (abilities.get(hit[2]) ?? 0) + 1); }
  });
  opFirst.sort((a, b) => a - b);
  return {
    op: { hit: opHits.length, of: opRounds, firstMedian: opFirst.length ? opFirst[opFirst.length >> 1] : null, rounds: opHits },
    trap: { hit: trapHits.length, of: rounds.length, abilities: [...abilities.entries()].sort((a, b) => b[1] - a[1]), rounds: trapHits },
  };
}
