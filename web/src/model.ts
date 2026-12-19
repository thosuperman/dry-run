// Exposure model — mirrors engine/dryrun/model.py. Units: centimetres, seconds after barriers drop.
export const CELL = 150;
const OFFSET = 2048, STRIDE = 4096, PAIR = 1 << 24;
export const R_NEAR = 800;

export interface Defender { agent: string; role: string; name?: string }
export interface HistRound {
  id: string; series: string; round: number; date: string; patch: string; event: string; vs: string;
  until: number; contact: number | null; won: boolean; plant: number | null; setup?: string;
  defenders: Defender[]; x: number[][]; y: number[][]; obs: number[];
  /** Scouting layers (pack version 2): [t, defenderIndex, ability, x, y, aimX, aimY] casts by the defenders,
   *  [defenderIndex, first, last] Operator windows, [t, k, x, y, targetX, targetY] Operator kills, team loadout value. */
  util?: [number, number, string, number, number, number, number][];
  op?: [number, number, number][];
  opk?: [number, number, number, number, number, number][];
  buy?: number; plant_xy?: [number, number] | null;
}
export interface Pack {
  kind: 'pack'; version: number; mode: 'synthetic' | 'grid-local'; notice: string;
  map: { name: string; cell: number; walk: number[] };
  vis: { K: number; pairs: number[] };
  team: { id: string; name: string }; side: string; seconds: number;
  h0: number[]; hopp: number[];
  calib: { w: number[] | null; features: string[]; rows: number; synthetic?: boolean };
  min_rounds: number; patch_notes?: { patch: string; change: string; status?: string; abilities?: string[] }[];
  history: HistRound[];
  own?: { team: string; rounds: OwnRound[] };
}
/** One of our own past attack rounds on this map: causal attacker positions per second (-1e9 = unknown). */
export interface OwnRound {
  id: string; series: string; round: number; date: string; patch: string; event: string; vs: string;
  contact: number | null; won: boolean; opening: boolean | null; plant: number | null; style?: string;
  agents: string[]; x: number[][]; y: number[][];
}

export const cellId = (x: number, y: number) => (Math.floor(x / CELL) + OFFSET) * STRIDE + (Math.floor(y / CELL) + OFFSET);
export const cellXY = (id: number): [number, number] => [(Math.floor(id / STRIDE) - OFFSET + 0.5) * CELL, ((id % STRIDE) - OFFSET + 0.5) * CELL];
export const pairKey = (a: number, b: number) => (a < b ? a * PAIR + b : b * PAIR + a);

/** A planned route: waypoints with arrival times (s). Position at second s is linear between waypoints. */
export interface Waypoint { x: number; y: number; t: number }
export function routeAt(route: Waypoint[], s: number): [number, number] | null {
  if (route.length === 0 || s < route[0].t) return route.length ? [route[0].x, route[0].y] : null;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    if (s <= b.t) { const f = b.t === a.t ? 1 : (s - a.t) / (b.t - a.t); return [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]; }
  }
  return null; // route finished
}

export type Status = 1 | 0 | -1;            // exposed | safe (fully observed) | unknown
export interface SecondResult {
  s: number; x: number; y: number;
  exposed: number; safe: number; unknown: number; unusable: number;
  share: number | null;                      // exposed / (exposed + safe)
  lo: number | null; hi: number | null;      // Wilson 95% interval of share
  hazard: number | null; cumulative: number | null;
  abstain: boolean; reason?: string;
  warn?: string;                             // evidence is usable but thin or mostly unobserved
  weak: boolean;                             // beyond the validated window (no out-of-sample skill after 40 s)
  perRound: { status: Status | null; who: number }[];
}

export function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

const logit = (p: number) => { const q = Math.min(Math.max(p, 1e-4), 1 - 1e-4); return Math.log(q / (1 - q)); };

export interface Abstain { minEffective: number; maxUnknownShare: number; warnUnknownShare: number; weakAfter: number }
// minEffective: fewer fully observed rounds than this -> no number. A high unobserved share is shown as a warning:
// the benchmark found the model keeps its skill there (docs/VALIDATION.md), and unknowns never count as safe.
export const DEFAULT_ABSTAIN: Abstain = { minEffective: 8, maxUnknownShare: 1.01, warnUnknownShare: 0.5, weakAfter: 40 };

/** Evaluate one or more attacker routes second by second against the opponent's historical rounds. */
export function evaluate(pack: Pack, vis: Set<number>, routes: Waypoint[][], abstain = DEFAULT_ABSTAIN, rounds?: HistRound[]): SecondResult[] {
  const end = Math.min(pack.seconds - 1, Math.max(0, ...routes.map(r => (r.length ? Math.floor(r[r.length - 1].t) : 0))));
  const points: [number, number][][] = [];
  for (let s = 0; s <= end; s++) points.push(routes.map(r => routeAt(r, s)).filter((p): p is [number, number] => p !== null));
  return evaluatePoints(pack, vis, points, abstain, rounds);
}

/** Core evaluation over explicit attacker positions per second (index = second). */
export function evaluatePoints(pack: Pack, vis: Set<number>, points: [number, number][][], abstain = DEFAULT_ABSTAIN, rounds?: HistRound[]): SecondResult[] {
  const hist = rounds ?? pack.history;
  const out: SecondResult[] = [];
  let surv = 1;
  for (let s = 0; s < points.length; s++) {
    const pts = points[s];
    const res: SecondResult = { s, x: pts[0]?.[0] ?? NaN, y: pts[0]?.[1] ?? NaN, exposed: 0, safe: 0, unknown: 0, unusable: 0,
      share: null, lo: null, hi: null, hazard: null, cumulative: null, abstain: true, weak: s >= abstain.weakAfter, perRound: [] };
    if (!pts.length) { out.push(res); continue; }
    const acells = pts.map(([x, y]) => cellId(x, y));
    for (const h of hist) {
      if (s >= h.until) { res.unusable++; res.perRound.push({ status: null, who: -1 }); continue; }
      const mask = h.obs[s]; let hit = -1, anyUnobserved = false;
      for (let k = 0; k < h.defenders.length; k++) {
        const observed = (mask >> k) & 1, dx = h.x[s][k], dy = h.y[s][k];
        if (!observed || dx < -1e8) { anyUnobserved = true; continue; }
        const dc = cellId(dx, dy);
        for (let a = 0; a < pts.length; a++) {
          if (Math.hypot(dx - pts[a][0], dy - pts[a][1]) <= R_NEAR || vis.has(pairKey(dc, acells[a]))) { hit = k; break; }
        }
        if (hit >= 0) break;
      }
      const status: Status = hit >= 0 ? 1 : anyUnobserved ? -1 : 0;
      if (status === 1) res.exposed++; else if (status === 0) res.safe++; else res.unknown++;
      res.perRound.push({ status, who: hit });
    }
    const usable = res.exposed + res.safe + res.unknown, eff = res.exposed + res.safe;
    if (eff > 0) { res.share = res.exposed / eff; [res.lo, res.hi] = wilson(res.exposed, eff); }
    const unkShare = usable ? res.unknown / usable : 1;
    res.abstain = eff < abstain.minEffective || unkShare >= abstain.maxUnknownShare;
    res.reason = eff < abstain.minEffective ? `only ${eff} classifiable rounds here` : unkShare >= abstain.maxUnknownShare ? `${Math.round(unkShare * 100)}% of rounds unobserved here` : undefined;
    if (!res.abstain && unkShare >= abstain.warnUnknownShare) res.warn = `${Math.round(unkShare * 100)}% of their rounds have a defender unobserved at this moment`;
    const w = pack.calib.w;
    if (w) {
      // with no observed round at this second, fall back to the opponent's own contact timing (baseline B1)
      res.hazard = res.share !== null ? 1 / (1 + Math.exp(-(w[0] + w[1] * logit(pack.hopp[s]) + w[2] * res.share))) : pack.hopp[s];
      surv *= 1 - res.hazard; res.cumulative = 1 - surv;
    }
    out.push(res);
  }
  return out;
}

/** Rounds that support (exposed early) and contradict (fully observed and never exposed) the risk read. */
export function evidence(pack: Pack, results: SecondResult[], rounds?: HistRound[]) {
  const hist = rounds ?? pack.history;
  return hist.map((h, i) => {
    let first: { s: number; who: number } | null = null, unknownSec = 0, safeSec = 0, endedSec = 0, routeSec = 0;
    for (const r of results) {
      const pr = r.perRound[i]; if (!pr) continue;               // route not on the map at this second
      routeSec++;
      if (pr.status === null) { endedSec++; continue; }          // the historical round had already ended or reached its own first fight
      if (pr.status === 1 && !first) first = { s: r.s, who: pr.who };
      if (pr.status === -1) unknownSec++; if (pr.status === 0) safeSec++;
    }
    const kind = first ? 'supports' : unknownSec === 0 && safeSec > 0 ? 'contradicts' : 'unclear';
    return { round: h, index: i, kind, first, unknownSec, safeSec, endedSec, routeSec };
  });
}

/** Finite-cohort exposure bounds when every unresolved eligible round could go either way. */
export function exposureBounds(r: Pick<SecondResult, 'exposed' | 'safe' | 'unknown'>) {
  const total = r.exposed + r.safe + r.unknown;
  return total ? { low: r.exposed / total, high: (r.exposed + r.unknown) / total, total } : null;
}
