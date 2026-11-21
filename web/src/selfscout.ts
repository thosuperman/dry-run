// Self-scout: replay our own past executes against the selected opponent's history.
import { DEFAULT_ABSTAIN, evaluatePoints, OwnRound, Pack, SecondResult } from './model';
import { newRoute, PACES, Plan, PlayerRoute } from './plan';

export interface OwnResult {
  round: OwnRound; flag: number | null; flagShare: number | null; peak: number | null;
  shareAtContact: number | null; contactKind: 'expected' | 'surprise' | 'unknown'; historyUsed: number; results: SecondResult[];
}

const valid = (v: number) => v > -1e8;

/** Positions per second straight from the recorded (causal) tracks; unknown attackers are simply absent. */
export function ownPoints(o: OwnRound, until: number): [number, number][][] {
  const out: [number, number][][] = [];
  for (let s = 0; s <= until && s < o.x.length; s++) {
    const pts: [number, number][] = [];
    for (let k = 0; k < o.x[s].length; k++) if (valid(o.x[s][k])) pts.push([o.x[s][k], o.y[s][k]]);
    out.push(pts);
  }
  return out;
}

/** Evaluate one own round. The opponent history excludes the same series, so a round is never judged
 *  against its own defenders. Stops at the round's real first fight. */
export function scoutOwn(pack: Pack, vis: Set<number>, o: OwnRound, abstain = DEFAULT_ABSTAIN): OwnResult {
  const rounds = pack.history.filter(h => h.series !== o.series);
  const until = Math.min(pack.seconds - 1, Math.floor(o.contact ?? 40));
  const base: OwnResult = { round: o, flag: null, flagShare: null, peak: null, shareAtContact: null, contactKind: 'unknown', historyUsed: rounds.length, results: [] };
  if (rounds.length < pack.min_rounds) return base;
  const results = evaluatePoints(pack, vis, ownPoints(o, until), abstain, rounds);
  for (const r of results) {
    if (r.abstain || r.share === null) continue;
    if (base.peak === null || r.share > base.peak) base.peak = r.share;
    if (base.flag === null && r.share >= 0.5) { base.flag = r.s; base.flagShare = r.share; }
  }
  const atContact = o.contact !== null ? results[Math.floor(o.contact)] : undefined;
  if (atContact && !atContact.abstain && atContact.share !== null) {
    base.shareAtContact = atContact.share; base.contactKind = atContact.share >= 0.5 ? 'expected' : 'surprise';
  }
  base.results = results;
  return base;
}

/** Turn a recorded round into an editable plan: one route per attacker who moved, a waypoint about every 3 s,
 *  holds added so the plan keeps the real timing at run pace. */
export function roundToPlan(o: OwnRound, name: string, until = 45): Plan {
  const routes: PlayerRoute[] = [];
  const end = Math.min(o.x.length - 1, Math.floor((o.contact ?? until) + 3), until);
  for (let k = 0; k < (o.x[0]?.length ?? 0); k++) {
    const samples: { s: number; x: number; y: number }[] = [];
    for (let s = 0; s <= end; s++) if (valid(o.x[s][k])) samples.push({ s, x: o.x[s][k], y: o.y[s][k] });
    if (samples.length < 2) continue;
    const moved = Math.hypot(samples.at(-1)!.x - samples[0].x, samples.at(-1)!.y - samples[0].y);
    if (moved < 600) continue;                                  // stayed put: not a route
    const picked = [samples[0]];
    for (const p of samples) if (p.s - picked.at(-1)!.s >= 3) picked.push(p);
    if (picked.at(-1) !== samples.at(-1)) picked.push(samples.at(-1)!);
    const r: PlayerRoute = { ...newRoute(routes.length), name: `P${routes.length + 1}`, start: picked[0].s, pace: PACES.run, pts: [] };
    picked.forEach((p, i) => {
      if (i > 0) {
        const prev = picked[i - 1], travel = Math.hypot(p.x - prev.x, p.y - prev.y) / PACES.run;
        r.pts[i - 1].hold = Math.max(0, Math.round((p.s - prev.s - travel) * 10) / 10);
      }
      r.pts.push({ x: p.x, y: p.y, hold: 0 });
    });
    routes.push(r);
    if (routes.length === 5) break;
  }
  return { id: Math.random().toString(36).slice(2, 10), name, routes: routes.length ? routes : [newRoute(0)], updated: Date.now() };
}
