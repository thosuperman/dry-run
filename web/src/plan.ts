// Plans: named sets of player routes. Times derive from pace, start delay and holds, so editing stays consistent.
import type { Waypoint } from './model';

export interface RoutePt { x: number; y: number; hold: number }           // hold: seconds waited after arriving
export interface PlayerRoute { id: string; name: string; color: string; start: number; pace: number; pts: RoutePt[] }
export interface Plan { id: string; name: string; routes: PlayerRoute[]; updated: number; preset?: boolean }

export const PLAYER_COLORS = ['#4aa8ff', '#a78bfa', '#f472b6', '#22d3ee', '#e5e7eb'];
export const PACES = { run: 540, walk: 300 } as const;                  // cm/s
const uid = () => Math.random().toString(36).slice(2, 10);

export function newRoute(index: number): PlayerRoute {
  return { id: uid(), name: `P${index + 1}`, color: PLAYER_COLORS[index % PLAYER_COLORS.length], start: 0, pace: PACES.run, pts: [] };
}
export function newPlan(name = 'Untitled plan'): Plan { return { id: uid(), name, routes: [newRoute(0)], updated: Date.now() }; }
export function clonePlan(p: Plan, name?: string): Plan {
  const c: Plan = JSON.parse(JSON.stringify(p)); c.id = uid(); c.name = name ?? `${p.name} (copy)`; c.updated = Date.now(); delete c.preset;
  c.routes.forEach(r => (r.id = uid())); return c;
}

/** Waypoints with arrival/departure times for the model. */
export function timed(r: PlayerRoute): Waypoint[] {
  const out: Waypoint[] = []; let t = r.start;
  r.pts.forEach((p, i) => {
    if (i > 0) t += Math.hypot(p.x - r.pts[i - 1].x, p.y - r.pts[i - 1].y) / r.pace;
    out.push({ x: p.x, y: p.y, t });
    if (p.hold > 0) { t += p.hold; out.push({ x: p.x, y: p.y, t }); }
  });
  return out;
}
export const arrival = (r: PlayerRoute, i: number) => timed({ ...r, pts: r.pts.slice(0, i + 1).map((p, j) => (j === i ? { ...p, hold: 0 } : p)) }).at(-1)?.t ?? r.start;
export const routeEnd = (r: PlayerRoute) => timed(r).at(-1)?.t ?? r.start;

// ---- persistence (per pack); storage may be unavailable, so every access is guarded ----
const KEY = (pack: string) => `dryrun.plans.v1.${pack}`;
export function loadPlans(pack: string): Plan[] | null {
  try { const raw = localStorage.getItem(KEY(pack)); if (!raw) return null; const v = JSON.parse(raw); return Array.isArray(v) && v.every(isPlan) ? v : null; }
  catch { return null; }
}
export function savePlans(pack: string, plans: Plan[]) { try { localStorage.setItem(KEY(pack), JSON.stringify(plans)); } catch { /* ignore */ } }
function isPlan(p: unknown): p is Plan {
  const q = p as Plan;
  return !!q && typeof q.id === 'string' && typeof q.name === 'string' && Array.isArray(q.routes) &&
    q.routes.every(r => Array.isArray(r.pts) && r.pts.every(pt => Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.hold)) && r.pace > 0);
}

/** Undo/redo over immutable snapshots of the plan list. */
export class History<T> {
  private past: string[] = []; private future: string[] = [];
  constructor(private limit = 100) {}
  record(state: T) { this.past.push(JSON.stringify(state)); if (this.past.length > this.limit) this.past.shift(); this.future = []; }
  undo(current: T): T | null { const p = this.past.pop(); if (!p) return null; this.future.push(JSON.stringify(current)); return JSON.parse(p); }
  redo(current: T): T | null { const f = this.future.pop(); if (!f) return null; this.past.push(JSON.stringify(current)); return JSON.parse(f); }
  get canUndo() { return this.past.length > 0; } get canRedo() { return this.future.length > 0; }
  clear() { this.past = []; this.future = []; }
}
