import { mainArea } from './area';
import { Camera } from './camera';
import { CELL, R_NEAR, cellId, pairKey, cellXY, DEFAULT_ABSTAIN, evaluate, exposureBounds, evidence, HistRound, Pack, SecondResult } from './model';
import { arrival, clonePlan, History, loadPlans, newPlan, newRoute, PACES, Plan, routeEnd, savePlans, timed } from './plan';
import { SYNTHETIC_PRESETS } from './presets';
import { OwnResult, roundToPlan, scoutOwn } from './selfscout';
import { briefSummary, compareOutcome, kindLabel, noExposureLine, NO_EXPOSURE, TAB_NOTES, unclearLine } from './labels';
import { compare, Comparison, observedOutcomes, staleRounds } from './stats';
import { BUCKETS, Kind, KIND_LABEL, kindOf, label as abilityLabel, opProfile, Spot, tendencyCheck, utilitySpots } from './scout';

interface CurvePoint { s: number; caught: number; lo: number; hi: number }

type Ev = ReturnType<typeof evidence>[number];
interface Eval { combined: SecondResult[]; perRoute: SecondResult[][]; curve: CurvePoint[]; ev: Ev[]; end: number }

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const mapCv = byId<HTMLCanvasElement>('map'), chartCv = byId<HTMLCanvasElement>('chart'), scrub = byId<HTMLInputElement>('scrub');
const planSel = byId<HTMLSelectElement>('planSel'), cmpSel = byId<HTMLSelectElement>('cmpSel'), freshBox = byId<HTMLInputElement>('fFresh');
const playBtn = byId('play'), helpDlg = byId('helpDlg');
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const riskColor = (r: SecondResult | undefined) => !r || r.abstain || r.share === null ? '#6b7280' : r.share >= 0.5 ? '#ff5a5f' : r.share >= 0.25 ? '#ffb547' : '#3ccf8e';

const S = {
  packPath: '', pack: null as Pack | null, vis: new Set<number>(), rounds: [] as HistRound[],
  filters: { recency: 'all', outcome: 'all', fresh: false },
  plans: [] as Plan[], planId: '', cmpId: '', active: 0, sel: null as { r: number; i: number } | null,
  t: 0, focus: -1, panel: 'read', evTab: 'supports' as Ev['kind'], playing: false,
  A: null as Eval | null, B: null as Eval | null, cmp: null as Comparison | null,
  bounds: { minx: 0, miny: 0, maxx: 1, maxy: 1 }, cells: [] as [number, number][], spawns: [] as { label: string; at: [number, number] }[],
  floor: null as { image: HTMLCanvasElement; x: number; y: number } | null,
  own: null as OwnResult[] | null, ownSel: -1,
  scout: { bucket: 0, kinds: new Set<Kind>(['trap', 'watch']), spot: -1, spots: [] as Spot[] },
  hist: new History<Plan[]>(), drag: null as null | { r: number; i: number; moved: boolean; recorded: boolean },
};
const plan = () => S.plans.find(p => p.id === S.planId)!;
const cmpPlan = () => S.plans.find(p => p.id === S.cmpId) ?? null;

const dateSpan = (rs: { date: string }[]) => { const d = rs.map(r => r.date).filter(Boolean).sort(); return d.length ? `${d[0]} to ${d.at(-1)}` : '—'; };
function toast(msg: string) { const t = byId('toast'); t.textContent = msg; t.hidden = false; clearTimeout((toast as any).h); (toast as any).h = setTimeout(() => (t.hidden = true), 2200); }

// ================= loading =================
async function readPackFile(path: string) {
  if (document.documentElement.hasAttribute('data-standalone')) {
    const embedded = document.getElementById('pack:' + path);
    if (!embedded) throw new Error('Pack absent from offline demo');
    return JSON.parse(embedded.textContent!);
  }
  const response = await fetch('./packs/' + path, { cache: 'no-store' });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

async function loadIndex() {
  const sel = byId<HTMLSelectElement>('pack'); sel.innerHTML = '';
  // Production builds never contain local packs (the build strips them), so only the dev server looks for them.
  const sources = [['synthetic', 'Synthetic demo (public)'], ['local', 'GRID data (local, restricted)']] as const;
  // GRID packs are served only by the dev server and, behind a password, to judges under /judges/.
  const judges = location.pathname.startsWith('/judges');
  const ordered = judges ? [sources[1], sources[0]] : sources;
  for (const [dir, label] of import.meta.env.DEV || judges ? ordered : sources.slice(0, 1)) {
    try {
      const idx = await readPackFile(dir + '/index.json'); const g = document.createElement('optgroup'); g.label = label;
      for (const p of idx.packs) {
        const o = document.createElement('option'); o.value = `${dir}/${p.file}`;
        o.textContent = `${p.team} · ${p.map}${p.perspective && p.perspective !== 'Your team' ? ` — ${p.perspective} opponent` : ''} (${p.rounds})`; g.appendChild(o);
      }
      sel.appendChild(g);
    } catch { /* folder absent */ }
  }
  if (!sel.options.length) { overlay('No opponent packs found. Run <code>dryrun synthetic</code> to create the demo packs.'); return; }
  sel.onchange = () => loadPack(sel.value);
  let fromHash = '';
  try { fromHash = decodeURIComponent(location.hash.slice(1)); } catch { /* malformed bookmark: use default */ }
  if ([...sel.options].some(o => o.value === fromHash)) sel.value = fromHash;
  await loadPack(sel.value);
}

async function loadPack(path: string) {
  stopPlay(); byId('guide').hidden = true; byId('runStatus').textContent = 'Live · updates as you edit';
  overlay('Loading opponent rounds…');
  try {
    const pack = await readPackFile(path) as Pack;
    if (pack.kind !== 'pack' || !Array.isArray(pack.history) || !pack.map?.walk?.length) throw new Error('not a Dry Run pack');
    S.pack = pack; S.packPath = path; S.vis = new Set(pack.vis.pairs); S.focus = -1; S.t = 0; S.sel = null; S.active = 0;
    history.replaceState(null, '', `#${encodeURIComponent(path)}`);
  } catch (e) { overlay(`Could not load this pack (${esc(String((e as Error).message))}).`); return; }
  const p = S.pack!;
  // Real feeds contain clusters of off-map positions (e.g. 70 cells far outside Lotus). Frame and draw only the
  // main walkable area: its largest connected region plus any region that lies within reach of it.
  S.cells = mainArea(p.map.walk);
  const xs = S.cells.map(c => c[0]), ys = S.cells.map(c => c[1]);
  const pad = 3 * CELL;
  S.bounds = { minx: Math.min(...xs) - pad, miny: Math.min(...ys) - pad, maxx: Math.max(...xs) + pad, maxy: Math.max(...ys) + pad }; S.floor = null;
  camera.reset(); cursor = null; byId('focus').textContent = '';
  // Orientation from recorded data only: attackers are held in spawn until 0:00, so our own recorded rounds show
  // where an attack starts. (Defenders set up during the buy phase, so their 0:00 positions are not a spawn.)
  const atkAt0 = (p.own?.rounds ?? []).flatMap(o => (o.x[0] ?? []).flatMap((x, k) => x > -1e8 ? [[x, o.y[0][k]] as [number, number]] : []));
  const bins = new Map<string, [number, number][]>();
  for (const q of atkAt0) { const key = `${Math.round(q[0] / 1000)},${Math.round(q[1] / 1000)}`; bins.set(key, [...(bins.get(key) ?? []), q]); }
  const top = [...bins.values()].sort((a, b) => b.length - a.length)[0];
  S.spawns = top && atkAt0.length >= 10 ? [{ label: 'ATTACK START', at: [top.reduce((s, q) => s + q[0], 0) / top.length, top.reduce((s, q) => s + q[1], 0) / top.length] }] : [];
  byId('mapName').textContent = p.map.name;
  scrub.max = String(p.seconds - 1);
  byId('judgesLink').hidden = location.pathname.startsWith('/judges') || import.meta.env.DEV;
  const chip = byId('mode'); chip.textContent = p.mode === 'synthetic' ? 'SYNTHETIC DEMO DATA' : location.pathname.startsWith('/judges') ? 'GRID DATA · JUDGES ONLY' : 'LOCAL GRID DATA · RESTRICTED';
  chip.className = `chip ${p.mode === 'synthetic' ? 'synthetic' : 'local'}`;
  byId('notice').textContent = p.notice;
  const inJudges = location.pathname.startsWith('/judges');
  byId('dataNote').innerHTML = p.mode === 'synthetic'
    ? `<b>Why synthetic?</b> The real Cloud9 and GRID match data is licensed and cannot be published, so this public demo runs on generated rounds (agent and ability names are invented). The judges' version runs this same app on real VALORANT Game Changers 2026 rounds, with real agents plus the Operator and utility scouting layer${inJudges ? ' (pick a GRID pack in the Opponent menu)' : ' (<a href="./judges/">judges area</a>; login is in the Devpost testing instructions)'}.`
    : '<b>Real data:</b> official VALORANT Game Changers 2026 rounds from GRID, available to judges only. Packs are never published or committed.';
  byId('helpData').textContent = p.mode === 'synthetic'
    ? 'You are looking at synthetic defensive rounds generated for the public demo. The method and the interface are identical on real data.'
    : 'You are looking at real defensive rounds from the licensed GRID data (judges only).';
  const note = p.patch_notes?.at(-1);
  byId('fFreshWrap').hidden = !note; if (note) byId('fFreshLabel').textContent = `Only rounds from patch ${note.patch} on`;
  S.filters.fresh = false; freshBox.checked = false;
  const saved = loadPlans(path);
  S.plans = saved ?? (p.mode === 'synthetic' ? SYNTHETIC_PRESETS.map(x => clonePlan(x, x.name)) : [newPlan('Plan A')]);
  S.planId = S.plans[0].id; S.cmpId = ''; guidePlans = null; S.hist.clear(); S.own = null; S.ownSel = -1;
  byId('tab-self').hidden = !p.own?.rounds.length;
  S.scout.spot = -1;
  overlay(null); renderPlanControls(); recompute(); setT(0); showPanel(hasScouting(p) ? 'scout' : 'read');
}

function overlay(html: string | null) { const o = byId('mapOverlay'); o.hidden = !html; if (html) o.innerHTML = html; }

// ================= compute =================
function filteredRounds(p: Pack): HistRound[] {
  // recency first ("their latest N rounds"), then narrowing filters
  let r = S.filters.recency === 'all' ? [...p.history] : p.history.slice(-Number(S.filters.recency));
  const note = p.patch_notes?.at(-1);
  if (S.filters.fresh && note) { const stale = new Set(staleRounds(r, note.patch)); r = r.filter((_, i) => !stale.has(i)); }
  if (S.filters.outcome !== 'all') r = r.filter(h => (S.filters.outcome === 'won') === h.won);
  return r;
}

function evalPlan(pl: Plan): Eval | null {
  const p = S.pack!; const routes = pl.routes.filter(r => r.pts.length >= 2);
  if (!routes.length || S.rounds.length < p.min_rounds) return null;
  const tr = routes.map(timed);
  const combined = evaluate(p, S.vis, tr, DEFAULT_ABSTAIN, S.rounds);
  const perRoute = pl.routes.map(r => (r.pts.length >= 2 ? evaluate(p, S.vis, [timed(r)], DEFAULT_ABSTAIN, S.rounds) : []));
  const end = combined.length - 1;
  const curve = combined.flatMap(r => r.cumulative === null ? [] : [{ s: r.s, caught: r.cumulative, lo: r.cumulative, hi: r.cumulative }]);
  return { combined, perRoute, curve, ev: evidence(p, combined, S.rounds), end };
}

let pending = 0;
function recompute() {
  if (!S.pack) return;
  S.rounds = filteredRounds(S.pack);
  if (S.focus >= S.rounds.length) S.focus = -1;
  S.A = evalPlan(plan());
  const c = cmpPlan(); S.B = c ? evalPlan(c) : null;
  if (S.A && S.B) { const h = Math.min(S.A.end, S.B.end, DEFAULT_ABSTAIN.weakAfter - 1);
    S.cmp = compare(observedOutcomes(S.A.combined, S.rounds, h), observedOutcomes(S.B.combined, S.rounds, h), h); } else S.cmp = null;
  renderRouteBar(); renderRead(); renderEvidence(); renderCompare(); draw();
  byId<HTMLButtonElement>('stress').disabled = !plan().routes.some(r => r.pts.length >= 2);
  byId<HTMLButtonElement>('undo').disabled = !S.hist.canUndo; byId<HTMLButtonElement>('redo').disabled = !S.hist.canRedo;
}
const recomputeSoon = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; recompute(); }); };
function mutate(fn: () => void, record = true) {
  if (!S.pack || !S.plans.length) return;                 // ignore edits while a pack is loading
  if (record) S.hist.record(S.plans);
  byId('runStatus').textContent = 'Plan updated · results recalculated';
  fn(); plan().updated = Date.now(); savePlans(S.packPath, S.plans); recompute();
}

// ================= plan controls =================
function renderPlanControls() {
  const opts = (sel: HTMLSelectElement, withNone: boolean) => {
    sel.innerHTML = withNone ? '<option value="">— none —</option>' : '';
    for (const p of S.plans) { if (withNone && p.id === S.planId) continue; const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; sel.appendChild(o); }
  };
  opts(planSel, false); planSel.value = S.planId;
  opts(cmpSel, true); cmpSel.value = S.cmpId;
}
planSel.onchange = e => { S.planId = (e.target as HTMLSelectElement).value; if (S.cmpId === S.planId) S.cmpId = ''; S.active = 0; S.sel = null; renderPlanControls(); recompute(); };
cmpSel.onchange = e => { S.cmpId = (e.target as HTMLSelectElement).value; if (S.cmpId) showPanel('compare'); recompute(); };
byId('planNew').onclick = () => mutate(() => { const p = newPlan(`Plan ${String.fromCharCode(65 + S.plans.length % 26)}`); S.plans.push(p); S.planId = p.id; S.active = 0; renderPlanControls(); });
byId('planDup').onclick = () => mutate(() => { const c = clonePlan(plan()); S.plans.push(c); S.cmpId = S.planId; S.planId = c.id; renderPlanControls(); toast('Duplicated — now comparing against the original'); showPanel('compare'); });
byId('planDel').onclick = () => {
  if (S.plans.length === 1) { toast('Keep at least one plan'); return; }
  mutate(() => { S.plans = S.plans.filter(p => p.id !== S.planId); S.planId = S.plans[0].id; if (!S.plans.some(p => p.id === S.cmpId)) S.cmpId = ''; renderPlanControls(); });
  toast('Plan deleted — undo with Ctrl/⌘ Z');
};
byId('planRename').onclick = () => {
  const inp = byId<HTMLInputElement>('planName'), sel = byId<HTMLSelectElement>('planSel');
  inp.value = plan().name; inp.hidden = false; sel.hidden = true; inp.focus(); inp.select();
  const done = (save: boolean) => { if (inp.hidden) return; inp.hidden = true; sel.hidden = false;
    if (save && inp.value.trim()) mutate(() => { plan().name = inp.value.trim(); renderPlanControls(); }); };
  inp.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); };
  inp.onblur = () => done(true);
};
byId('undo').onclick = () => undoRedo(false); byId('redo').onclick = () => undoRedo(true);
function undoRedo(redo: boolean) {
  const v = redo ? S.hist.redo(S.plans) : S.hist.undo(S.plans); if (!v) return;
  S.plans = v; if (!S.plans.some(p => p.id === S.planId)) S.planId = S.plans[0].id;
  if (!S.plans.some(p => p.id === S.cmpId)) S.cmpId = '';
  S.sel = null; S.active = Math.min(S.active, plan().routes.length - 1); toast(redo ? 'Change redone' : 'Change undone'); savePlans(S.packPath, S.plans); renderPlanControls(); recompute();
}

// ================= route bar =================
function renderRouteBar() {
  const bar = byId('routebar'), pl = plan(); bar.innerHTML = '';
  pl.routes.forEach((r, i) => {
    const b = document.createElement('button'); b.className = `player ${i === S.active ? 'on' : ''}`;
    const first = S.A?.perRoute[i]?.find(x => !x.abstain && x.share !== null && x.share >= 0.5);
    b.innerHTML = `<i style="background:${r.color}"></i>${esc(r.name)} <span class="muted">${r.pts.length ? fmt(routeEnd(r)) : 'empty'}</span>${first ? `<span class="hot">seen ${fmt(first.s)}</span>` : ''}`;
    b.title = `Select ${r.name} (${i + 1})`; b.onclick = () => { S.active = i; S.sel = null; renderRouteBar(); draw(); };
    if (pl.routes.length > 1) { const x = document.createElement('span'); x.className = 'x'; x.textContent = '×'; x.title = `Remove ${r.name}`;
      x.onclick = ev => { ev.stopPropagation(); mutate(() => { pl.routes.splice(i, 1); S.active = Math.max(0, Math.min(S.active, pl.routes.length - 1)); S.sel = null; }); }; b.appendChild(x); }
    bar.appendChild(b);
  });
  if (pl.routes.length < 5) { const add = document.createElement('button'); add.textContent = '+ Player'; add.title = 'Add player route (N)'; add.onclick = addPlayer; bar.appendChild(add); }
  const r = pl.routes[S.active]; if (!r) return;
  const sp = document.createElement('span'); sp.className = 'spacer'; bar.appendChild(sp);
  const pace = document.createElement('select'); pace.title = `${r.name} pace`;
  pace.innerHTML = `<option value="${PACES.run}">Run 5.4 m/s</option><option value="${PACES.walk}">Walk 3.0 m/s</option>`; pace.value = String(r.pace);
  pace.onchange = () => mutate(() => (r.pace = Number(pace.value)));
  const start = document.createElement('input'); start.type = 'number'; start.min = '0'; start.max = '60'; start.step = '1'; start.value = String(r.start); start.id = 'startDelay'; start.title = `${r.name} start delay (s): applies automatically`;
  let startTimer = 0;
  const applyStart = () => {
    window.clearTimeout(startTimer);
    const v = Math.max(0, Math.min(60, Math.round(Number(start.value) || 0)));
    if (v === r.start) { byId('runStatus').textContent = 'Live · updates as you edit'; return; }
    const keep = document.activeElement === start;
    mutate(() => (r.start = v));
    toast(`${r.name} now starts at ${v} s · results recalculated`);
    if (keep) byId<HTMLInputElement>('startDelay').focus();
  };
  start.oninput = () => { window.clearTimeout(startTimer); byId('runStatus').textContent = 'Applying start delay…'; startTimer = window.setTimeout(applyStart, 450); };
  start.onchange = applyStart;
  const lab = document.createElement('label'); lab.className = 'inline'; lab.append(`${r.name} `, pace, ' start ', start, ' s');
  const startHint = document.createElement('span'); startHint.className = 'muted hint-inline'; startHint.textContent = 'applies automatically'; lab.append(startHint);
  const hold = document.createElement('button'); hold.textContent = 'Hold +3 s'; hold.title = 'Hold at the selected (or last) waypoint (H)'; hold.onclick = holdSel;
  const clr = document.createElement('button'); clr.textContent = 'Clear route'; clr.disabled = !r.pts.length; clr.onclick = () => mutate(() => { r.pts = []; S.sel = null; });
  bar.append(lab, hold, clr);
}
function addPlayer() { const pl = plan(); if (pl.routes.length >= 5) return; mutate(() => { pl.routes.push(newRoute(pl.routes.length)); S.active = pl.routes.length - 1; S.sel = null; }); }
function holdSel() {
  const r = plan().routes[S.active]; if (!r?.pts.length) return;
  const i = S.sel && S.sel.r === S.active ? S.sel.i : r.pts.length - 1;
  mutate(() => (r.pts[i].hold += 3)); toast(`${r.name} holds ${r.pts[i].hold} s at waypoint ${i + 1}`);
}

// ================= map =================
const camera = new Camera();
let density = false, links = true;
let cursor: [number, number] | null = null;

function view() {
  const { width: w, height: h } = mapCv.getBoundingClientRect();
  return { w, h, dpr: Math.min(2, window.devicePixelRatio || 1), ...camera.project(w, h, S.bounds) };
}

function makeFloor() {
  const cells = S.cells;
  const xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y);
  const x = Math.min(...xs) - CELL / 2, y = Math.max(...ys) + CELL / 2;
  const scale = 6;
  const image = document.createElement('canvas');
  image.width = (Math.round((Math.max(...xs) - Math.min(...xs)) / CELL) + 1) * scale;
  image.height = (Math.round((Math.max(...ys) - Math.min(...ys)) / CELL) + 1) * scale;
  const g = image.getContext('2d')!;
  const occupied = new Set(cells.map(([cx, cy]) => cellId(cx, cy)));
  for (const [cx, cy] of cells) {
    const px = Math.round((cx - x) / CELL - .5) * scale;
    const py = Math.round((y - cy) / CELL - .5) * scale;
    g.fillStyle = '#233a50';
    g.fillRect(px, py, scale, scale);
    g.fillStyle = '#45718e';
    if (!occupied.has(cellId(cx - CELL, cy))) g.fillRect(px, py, 1, scale);
    if (!occupied.has(cellId(cx + CELL, cy))) g.fillRect(px + scale - 1, py, 1, scale);
    if (!occupied.has(cellId(cx, cy + CELL))) g.fillRect(px, py, scale, 1);
    if (!occupied.has(cellId(cx, cy - CELL))) g.fillRect(px, py + scale - 1, scale, 1);
  }
  return { image, x, y };
}

function draw() {
  const v = view();
  if (mapCv.width !== Math.round(v.w * v.dpr)) mapCv.width = Math.round(v.w * v.dpr);
  if (mapCv.height !== Math.round(v.h * v.dpr)) mapCv.height = Math.round(v.h * v.dpr);
  const g = mapCv.getContext('2d')!;
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  g.clearRect(0, 0, v.w, v.h);
  if (!S.pack) return;
  g.strokeStyle = 'rgba(110,162,201,.12)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = v.w / 2 % 36; x < v.w; x += 36) { g.moveTo(x, 0); g.lineTo(x, v.h); }
  for (let y = v.h / 2 % 36; y < v.h; y += 36) { g.moveTo(0, y); g.lineTo(v.w, y); }
  g.stroke();
  const floor = S.floor ??= makeFloor();
  const [left, top] = v.toPx(floor.x, floor.y);
  g.drawImage(floor.image, left, top, floor.image.width * CELL * v.sc / 6, floor.image.height * CELL * v.sc / 6);
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const free = (r: { x: number; y: number; w: number; h: number }) => !placed.some(o => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
  if (S.pack.mode === 'synthetic' && v.w >= 550) {
    g.font = '600 10px ui-monospace, monospace';
    g.fillStyle = '#a8c4db';
    g.textAlign = 'center';
    for (const [label, x, y] of [['A SITE', 14, 53], ['MID', 42, 58], ['B SITE', 69, 53]] as const) {
      const [lx, ly] = v.toPx(x * CELL, y * CELL), w = g.measureText(label).width;
      g.fillText(label, lx, ly); placed.push({ x: lx - w / 2 - 2, y: ly - 11, w: w + 4, h: 14 });
    }
    g.textAlign = 'start';
  }
  if (v.w >= 420) {
    g.font = '600 9px ui-monospace, monospace'; g.textAlign = 'center';
    for (const { label, at } of S.spawns) {
      const [x, y] = v.toPx(...at), w = g.measureText(label).width + 10;
      g.fillStyle = 'rgba(8,16,26,.82)'; g.fillRect(x - w / 2, y + 12, w, 14);
      g.fillStyle = '#f0abfc'; g.fillText(label, x, y + 22);
    }
    g.textAlign = 'start';
  }
  byId('zoomLevel').textContent = Math.round(camera.zoom * 100) + '%';
  const keyEl = byId('planKey'), cpk = cmpPlan();
  keyEl.hidden = !cpk; if (cpk) keyEl.innerHTML = `<b style="color:#61d8ff">A =</b> ${esc(plan().name)} (solid) · <b style="color:#ffb547">B =</b> ${esc(cpk.name)} (dashed)`;
  byId('mapContext').textContent = S.focus >= 0 ? 'Selected round replay' : density ? 'Observed defender density' : 'Historical defense · planned attack';
  const s = S.t, res = S.A?.combined[s];
  if (density && S.focus < 0) {
    const bins = new Map<number, number>();
    for (const h of S.rounds) {
      if (s >= h.until) continue;
      for (let k = 0; k < h.defenders.length; k++) {
        if (!(h.obs[s] & (1 << k)) || h.x[s][k] < -1e8) continue;
        const id = cellId(h.x[s][k], h.y[s][k]);
        bins.set(id, (bins.get(id) ?? 0) + 1);
      }
    }
    for (const [id, count] of bins) {
      const [px, py] = v.toPx(...cellXY(id));
      const radius = Math.max(10, CELL * v.sc * 2);
      const glow = g.createRadialGradient(px, py, 0, px, py, radius);
      glow.addColorStop(0, `rgba(80,209,255,${Math.min(.72, .09 * count)})`);
      glow.addColorStop(1, 'rgba(80,209,255,0)');
      g.fillStyle = glow;
      g.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    }
  }
  // opponent defenders at time s
  if (S.panel === 'scout' && S.focus < 0) drawScout(g, v);
  const idx = S.focus >= 0 ? [S.focus] : density || S.panel === 'scout' ? [] : S.rounds.map((_, i) => i);
  for (const i of idx) {
    const h = S.rounds[i]; if (!h || (s >= h.until && S.focus < 0)) continue;
    const pr = res?.perRound[i];
    for (let k = 0; k < h.defenders.length; k++) {
      const x = h.x[s]?.[k], y = h.y[s]?.[k]; if (x === undefined || x < -1e8) continue;
      const observed = (h.obs[s] >> k) & 1, [px, py] = v.toPx(x, y), big = S.focus >= 0;
      g.beginPath(); g.arc(px, py, big ? 7 : 3, 0, Math.PI * 2);
      if (!observed) { g.strokeStyle = 'rgba(170,180,195,.5)'; g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); continue; }
      const hit = pr?.status === 1 && pr.who === k;
      if (hit && big && links) {
        g.save();
        g.strokeStyle = '#ff9a9e';
        g.lineWidth = 1.5;
        g.setLineDash([5, 4]);
        for (const route of S.A?.perRoute ?? []) {
          const point = route[s];
          if (!point || Number.isNaN(point.x)) continue;
          if (Math.hypot(x - point.x, y - point.y) > R_NEAR && !S.vis.has(pairKey(cellId(x, y), cellId(point.x, point.y)))) continue;
          g.beginPath(); g.moveTo(px, py); g.lineTo(...v.toPx(point.x, point.y)); g.stroke();
        }
        g.restore();
      }
      g.fillStyle = hit ? 'rgba(255,90,95,.95)' : big ? 'rgba(74,168,255,.9)' : 'rgba(74,168,255,.25)'; g.fill();
      if (big) { g.fillStyle = '#cbd5e1'; g.font = '11px ui-sans-serif, system-ui'; g.fillText(h.defenders[k].agent || h.defenders[k].role, px + 9, py + 4); }
    }
  }
  // self-scout: the selected past round of our own (recorded tracks up to its first fight)
  const ownR = S.panel === 'self' && S.own && S.ownSel >= 0 ? S.own[S.ownSel] : null;
  if (ownR) {
    const o = ownR.round, until = Math.min(o.x.length - 1, Math.floor(o.contact ?? 40));
    for (let k = 0; k < (o.x[0]?.length ?? 0); k++) {
      g.strokeStyle = 'rgba(232,121,249,.85)'; g.lineWidth = 2.5; g.beginPath(); let started = false;
      for (let t = 0; t <= until; t++) { const x = o.x[t][k], y = o.y[t][k]; if (x < -1e8) continue; const [px, py] = v.toPx(x, y); started ? g.lineTo(px, py) : g.moveTo(px, py); started = true; }
      g.stroke();
      let j = Math.min(s, until); while (j > 0 && o.x[j][k] < -1e8) j--;
      if (o.x[j]?.[k] > -1e8) { const [px, py] = v.toPx(o.x[j][k], o.y[j][k]); g.fillStyle = '#e879f9'; g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill(); }
    }
  }
  // comparison plan (ghost)
  const cp = cmpPlan();
  const tag = (text: string, px: number, py: number, color: string) => {
    g.font = '800 11px ui-sans-serif, system-ui'; const w = g.measureText(text).width + 10;
    g.fillStyle = color; g.beginPath(); g.roundRect(px - w / 2, py - 9, w, 18, 4); g.fill();
    g.fillStyle = '#04121b'; g.textAlign = 'center'; g.fillText(text, px, py + 4); g.textAlign = 'start';
  };
  if (cp) { g.setLineDash([8, 6]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,181,71,.9)';
    for (const r of cp.routes) { if (r.pts.length < 2) continue; g.beginPath(); r.pts.forEach((p, j) => { const [px, py] = v.toPx(p.x, p.y); j ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); }
    g.setLineDash([]);
    const first = cp.routes.find(r => r.pts.length >= 2); if (first) { const [px, py] = v.toPx(first.pts[0].x, first.pts[0].y); tag('B', px - 6, py + 22, '#ffb547'); } }
  // routes: risk ribbon + waypoints (faded while a past round of ours is shown)
  const pl = plan();
  const baseA = ownR ? 0.3 : 1; g.globalAlpha = baseA;
  pl.routes.forEach((r, ri) => {
    const rr = S.A?.perRoute[ri] ?? [];
    g.lineCap = 'round';
    if (r.pts.length > 1) {
      for (const [color, width] of [['#06101a', 14], [r.color, ri === S.active ? 11 : 9]] as const) {
        g.strokeStyle = color; g.lineWidth = width;
        g.beginPath();
        r.pts.forEach((p, i) => i ? g.lineTo(...v.toPx(p.x, p.y)) : g.moveTo(...v.toPx(p.x, p.y)));
        g.stroke();
      }
    }
    if (rr.length) {
      for (let k = 1; k < rr.length; k++) {
        const a = rr[k - 1], b = rr[k]; if (isNaN(a.x) || isNaN(b.x)) continue;
        const [x0, y0] = v.toPx(a.x, a.y), [x1, y1] = v.toPx(b.x, b.y);
        g.globalAlpha = baseA * (b.weak ? 0.45 : 1); g.lineWidth = ri === S.active ? 6 : 4; g.strokeStyle = riskColor(b);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
      g.globalAlpha = baseA;
    } else if (r.pts.length === 1) { /* single point: nothing to colour yet */ }
    r.pts.forEach((p, i) => {
      const [px, py] = v.toPx(p.x, p.y), sel = S.sel?.r === ri && S.sel.i === i;
      g.beginPath(); g.arc(px, py, sel ? 7 : 5, 0, Math.PI * 2); g.fillStyle = r.color; g.fill();
      g.lineWidth = sel ? 3 : 1.5; g.strokeStyle = sel ? '#fff' : '#0b0f15'; g.stroke();
      if (ri === S.active || sel) {
        g.font = '11px ui-sans-serif, system-ui';
        const text = `${r.name}·${i + 1} ${fmt(arrival(r, i))}${p.hold ? ` +${p.hold}s` : ''}`, w = g.measureText(text).width + 8;
        const box = { x: px + 8, y: py - 22, w, h: 15 }, must = sel || i === 0 || i === r.pts.length - 1;
        if (must || free(box)) { placed.push(box); g.fillStyle = 'rgba(6,16,26,.86)'; g.fillRect(box.x, box.y, box.w, box.h); g.fillStyle = '#dbe7f3'; g.fillText(text, box.x + 4, box.y + 11); }
      }
    });
    if (r.pts.length > 1 && cp && ri === pl.routes.findIndex(x => x.pts.length > 1)) { const [px, py] = v.toPx(r.pts[0].x, r.pts[0].y); tag('A', px - 6, py - 22, '#61d8ff'); }
    // current position marker
    const now = rr[s];
    if (now && !isNaN(now.x)) { const [px, py] = v.toPx(now.x, now.y); g.strokeStyle = r.color; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 10, 0, Math.PI * 2); g.stroke(); }
  });
  g.globalAlpha = 1;
  if (cursor) {
    const [x, y] = v.toPx(...cursor);
    g.strokeStyle = '#b8ecff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.moveTo(x, y - 10); g.lineTo(x, y + 10); g.stroke();
  }
  const marker = byId('encounter');
  const warning = firstWarning();
  marker.hidden = !warning || S.focus >= 0;
  if (warning && s === warning.s && Number.isFinite(warning.x)) {
    const [x, y] = v.toPx(warning.x, warning.y);
    g.strokeStyle = '#ff8d92'; g.lineWidth = 1;
    g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.stroke();
  }
  if (warning) marker.textContent = `Inspect exposure · ${fmt(warning.s)}`;
  drawChart();
}
function hitPoint(px: number, py: number) {
  const v = view(), pl = plan();
  const order = [S.active, ...pl.routes.map((_, i) => i).filter(i => i !== S.active)];
  for (const ri of order) for (let i = pl.routes[ri].pts.length - 1; i >= 0; i--) {
    const p = pl.routes[ri].pts[i], [x, y] = v.toPx(p.x, p.y); if (Math.hypot(x - px, y - py) <= 9) return { r: ri, i };
  }
  return null;
}
let pan: { x: number; y: number } | null = null, suppressPlot = false;
const evPos = (e: MouseEvent) => { const r = mapCv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
mapCv.addEventListener('pointerdown', e => {
  if (e.shiftKey || e.button === 1) { pan = { x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
  if (e.button !== 0 || !S.pack) return;
  const [px, py] = evPos(e), hit = hitPoint(px, py);
  if (hit) { S.sel = hit; S.active = hit.r; S.drag = { ...hit, moved: false, recorded: false }; renderRouteBar(); draw(); }
  else S.drag = null;
});
window.addEventListener('pointermove', e => {
  if (pan) {
    camera.x += e.clientX - pan.x; camera.y += e.clientY - pan.y;
    pan = { x: e.clientX, y: e.clientY };
    draw(); return;
  }
  if (!S.drag) { if (S.pack) { const [px, py] = evPos(e); mapCv.style.cursor = hitPoint(px, py) ? 'grab' : 'crosshair'; } return; }
  const [px, py] = evPos(e), [x, y] = view().toWorld(px, py);
  if (!S.drag.recorded) { S.hist.record(S.plans); S.drag.recorded = true; }
  const p = plan().routes[S.drag.r].pts[S.drag.i]; p.x = x; p.y = y; S.drag.moved = true; mapCv.style.cursor = 'grabbing'; recomputeSoon();
});
window.addEventListener('pointerup', () => { if (pan) { pan = null; suppressPlot = true; setTimeout(() => suppressPlot = false, 0); } if (S.drag?.moved) savePlans(S.packPath, S.plans); setTimeout(() => (S.drag = null), 0); });
mapCv.addEventListener('click', e => {
  if (!S.pack || S.drag || suppressPlot) return;
  const [px, py] = evPos(e); if (hitPoint(px, py)) return;
  const [x, y] = view().toWorld(px, py), r = plan().routes[S.active];
  mutate(() => { r.pts.push({ x, y, hold: 0 }); S.sel = { r: S.active, i: r.pts.length - 1 }; });
});
mapCv.addEventListener('contextmenu', e => {
  if (!S.pack) return;
  e.preventDefault(); const [px, py] = evPos(e), hit = hitPoint(px, py); if (!hit) return;
  mutate(() => { plan().routes[hit.r].pts.splice(hit.i, 1); S.sel = null; });
});
mapCv.addEventListener('dblclick', e => {
  if (!S.pack) return;
  const [px, py] = evPos(e), hit = hitPoint(px, py); if (!hit) return;
  S.sel = hit; S.active = hit.r; holdSel();
});

// ================= timeline chart =================
// The chart shows the validated 0:40 window plus a short margin; the scrubber still reaches the end of the round.
const chartSeconds = () => Math.min(S.pack?.seconds ?? 90, DEFAULT_ABSTAIN.weakAfter + 20);
function drawChart() {
  const r = chartCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  chartCv.width = Math.round(r.width * dpr); chartCv.height = Math.round(r.height * dpr);
  const g = chartCv.getContext('2d')!; g.scale(dpr, dpr); g.clearRect(0, 0, r.width, r.height);
  const weak = DEFAULT_ABSTAIN.weakAfter;
  const n = chartSeconds(), L = 40, B = 18, W = r.width - L - 10, H = r.height - B - 8;
  const X = (s: number) => L + (Math.min(s, n - 1) / (n - 1)) * W, Y = (v: number) => 6 + (1 - v) * H;
  g.fillStyle = 'rgba(148,163,184,.06)'; g.fillRect(X(weak), 6, X(n - 1) - X(weak), H);
  g.fillStyle = '#9eb1c8'; g.font = '10px ui-sans-serif, system-ui'; if (W > 430) g.fillText('Beyond validated window', X(weak) + 6, 16);
  g.strokeStyle = '#1f2937'; g.fillStyle = '#8b98a8'; g.font = '11px ui-sans-serif, system-ui';
  for (const v of [0, 0.5, 1]) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(L + W, Y(v)); g.stroke(); g.fillText(pct(v), 4, Y(v) + 4); }
  for (let s = 0; s < n; s += 15) g.fillText(fmt(s), X(s) - 10, r.height - 3);
  const R = (S.A?.combined ?? []).filter(x => x.s < n);
  for (const x of R) { const tot = x.exposed + x.safe + x.unknown; if (!tot) continue; const u = x.unknown / tot;
    g.fillStyle = 'rgba(255,181,71,.28)'; g.fillRect(X(x.s) - 2, Y(u), 4, Y(0) - Y(u)); }
  g.fillStyle = 'rgba(74,168,255,.16)';
  for (const point of R) {
    if (point.abstain || point.lo === null || point.hi === null) continue;
    const width = W / (n - 1);
    g.fillRect(X(point.s) - width / 2, Y(point.hi), width, Y(point.lo) - Y(point.hi));
  }
  const line = (rs: SecondResult[], colorFn: (r: SecondResult) => string, dash: number[]) => {
    for (let i = 1; i < rs.length; i++) { const a = rs[i - 1], b = rs[i]; if (a.abstain || b.abstain || a.share === null || b.share === null) continue;
      g.strokeStyle = colorFn(b); g.lineWidth = 2.5; g.setLineDash(b.abstain ? [3, 3] : dash);
      g.beginPath(); g.moveTo(X(a.s), Y(a.share)); g.lineTo(X(b.s), Y(b.share)); g.stroke(); }
    g.setLineDash([]);
  };
  if (S.B) line(S.B.combined.filter(x => x.s < n), () => 'rgba(255,181,71,.8)', [6, 4]);
  line(R, riskColor, []);
  g.strokeStyle = '#e5e7eb'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(S.t), 4); g.lineTo(X(S.t), Y(0)); g.stroke();
}

function drawCurve(cv: HTMLCanvasElement, curves: { c: CurvePoint[]; color: string; label: string }[]) {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const g = cv.getContext('2d')!; g.scale(dpr, dpr);
  const n = Math.max(1, ...curves.map(series => series.c.at(-1)?.s ?? 0)), L = 34, B = 16, W = r.width - L - 8, H = r.height - B - 8;
  const X = (s: number) => L + (s / n) * W, Y = (v: number) => 6 + (1 - v) * H;
  g.strokeStyle = '#1f2937'; g.fillStyle = '#8b98a8'; g.font = '10px ui-sans-serif, system-ui';
  for (const v of [0, 0.5, 1]) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(L + W, Y(v)); g.stroke(); g.fillText(pct(v), 2, Y(v) + 3); }
  for (let s = 0; s <= n; s += Math.max(5, Math.round(n / 5 / 5) * 5)) g.fillText(fmt(s), X(s) - 9, r.height - 2);
  for (const { c, color } of curves) {
    g.fillStyle = color + '22'; g.beginPath(); c.forEach((p, i) => (i ? g.lineTo(X(p.s), Y(p.hi)) : g.moveTo(X(p.s), Y(p.hi))));
    [...c].reverse().forEach(p => g.lineTo(X(p.s), Y(p.lo))); g.fill();
    g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
    c.forEach((p, i) => { if (i) { g.lineTo(X(p.s), Y(c[i - 1].caught)); } g[i ? 'lineTo' : 'moveTo'](X(p.s), Y(p.caught)); }); g.stroke();
  }
}

// ================= Read panel =================
let modelOpen = false;   // the model-statistics drawer stays as the coach left it
const firstWarning = () => S.A?.combined.find(r => !r.abstain && !r.weak && r.share !== null && r.share >= 0.5);

const medObs = (c: Comparison) => { const v = c.rounds.map(r => r.observed).sort((a, b) => a - b); return v.length ? `${v[Math.floor(v.length / 2)]} of ${c.horizon + 1} window seconds` : 'none'; };
// One plain sentence that reconciles the three counts a reader meets: rounds in view, classifiable, unresolved.
function denominators(r: SecondResult) {
  const total = r.exposed + r.safe + r.unknown;
  return `<p class="small muted denom"><b>${S.rounds.length} rounds</b> are in view${total !== S.rounds.length ? ` (${total} still being played at ${fmt(r.s)})` : ''}. At ${fmt(r.s)}, <b>${r.exposed + r.safe} are classifiable</b> (a defender clearly had the route, or every defender was observed and none did) and <b>${r.unknown} are unresolved</b> (a defender was out of sight in the feed, so Dry Run does not guess).</p>`;
}
function renderRead() {
  const el = byId('panel-read'), p = S.pack!, pl = plan(), A = S.A;
  const head = `<div class="eyebrow">${esc(p.team.name)} defending ${esc(p.map.name)} · ${S.rounds.length} rounds in view</div>
    <p class="small muted live">Live result for the plan on the map: it recalculates on every edit. “Run stress test” parks the timeline on the first warning.</p>`;
  if (S.rounds.length < p.min_rounds) {
    el.innerHTML = `${head}<div class="big abstain">Not enough history</div><p>Only ${S.rounds.length} of their defensive rounds match the current filters. Dry Run needs at least ${p.min_rounds} before it reports anything. Widen the evidence filters.</p>`; return;
  }
  if (!A) {
    const presets = p.mode === 'synthetic' ? `<div class="presets">${S.plans.filter(x => x.routes.some(r => r.pts.length >= 2)).slice(0, 4).map(x => `<button data-plan="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '';
    el.innerHTML = `${head}<div class="big">Draw the execute</div>
      <ol class="steps"><li>Click the map to place waypoints for <b>${esc(pl.routes[S.active]?.name ?? 'P1')}</b>. Times follow the pace.</li>
      <li>Add players with <b>+ Player</b>, holds with <b>double-click</b>.</li><li>Read where their defenders already had eyes on your route, and open the rounds behind it.</li></ol>
      ${presets ? `<div class="small muted">Or open a prepared plan:</div>${presets}` : ''}`;
    el.querySelectorAll<HTMLButtonElement>('[data-plan]').forEach(b => (b.onclick = () => { S.planId = b.dataset.plan!; renderPlanControls(); recompute(); }));
    return;
  }
  const R = A.combined, hot = firstWarning();
  const conf = R.filter(r => !r.abstain && r.share !== null);
  const worst = conf.reduce<SecondResult | null>((m, r) => (!m || r.share! > m.share! ? r : m), null);
  const who = (r: SecondResult) => { const ri = A.perRoute.findIndex(pr => pr[r.s] && !pr[r.s].abstain && (pr[r.s].share ?? 0) >= 0.5); return ri >= 0 ? pl.routes[ri].name : 'the group'; };
  const big = hot
    ? `<div class="big">${hot.lo! >= 0.5 ? 'Likely' : 'Possibly'} seen by <span class="red">${fmt(hot.s)}</span></div><p>At that moment a defender was within 8 m of, or had an established sightline to, ${esc(who(hot))} in <b>${hot.exposed} of ${hot.exposed + hot.safe}</b> classifiable rounds (${pct(hot.share!)}, 95% CI ${pct(hot.lo!)}–${pct(hot.hi!)}).</p>${denominators(hot)}`
    : worst ? `<div class="big">No supported early warning</div><p>Highest exposure is ${pct(worst.share!)} at ${fmt(worst.s)} (${worst.exposed} of ${worst.exposed + worst.safe} classifiable rounds, CI ${pct(worst.lo!)}–${pct(worst.hi!)}).</p>${denominators(worst)}`
    : `<div class="big abstain">Not enough evidence along this route</div>`;
  const reference = hot ?? worst;
  const bounds = reference && exposureBounds(reference);
  const sensitivity = reference && bounds ? `<section class="coverage-read">
    <div class="coverage-title">Exposure across all eligible rounds <strong>${pct(bounds.low)}–${pct(bounds.high)}</strong></div>
    <div class="coverage-bar" aria-hidden="true"><i style="width:${bounds.low * 100}%"></i><i style="width:${(bounds.high - bounds.low) * 100}%"></i></div>
    <p class="small">At ${fmt(reference.s)} · ${reference.exposed} exposed · ${reference.safe} no exposure seen · ${reference.unknown} unresolved.
    The range covers both possible outcomes for every unresolved round.</p>
    </section>` : '';
  const last = A.curve[A.curve.length - 1];
  const caughtObs = A.ev.filter(e => e.kind === 'supports').length, clean = A.ev.filter(e => e.kind === 'contradicts').length;
  const curve = !last ? '<p class="small">First-contact probability unavailable for this pack.</p>' : `<div class="sub-h">${p.calib.synthetic ? 'Synthetic model' : 'Model estimate'}: chance the first fight has started, by time</div><canvas id="curveA" class="curve"></canvas>
    <div class="small muted">By ${fmt(A.end)}: <b>${pct(last.caught)}</b>. ${p.calib.synthetic ? 'Demo weights, not fitted.' : 'The historical benchmark improved first-contact log loss by 1.3% over opponent timing.'} The exposure rule flagged the route in <b>${caughtObs}</b> rounds and saw no exposure in the observed moments in <b>${clean}</b>; ${S.rounds.length - caughtObs - clean} rounds can't tell. These three add up to all ${S.rounds.length} rounds in view and cover the whole route, so they differ from the single-second counts above.</div>`;
  const players = pl.routes.map((r, i) => { const rr = A.perRoute[i]; if (!rr?.length) return '';
    const f = rr.find(x => !x.abstain && !x.weak && x.share !== null && x.share >= 0.5);
    return `<li><i style="background:${r.color}"></i>${esc(r.name)}: ${f ? `first above 50% at <b>${fmt(f.s)}</b> (${pct(f.share!)})` : 'no supported early warning'}</li>`; }).join('');
  const abst = R.filter(r => r.abstain).length, warn = R.filter(r => r.warn).length, weak = R.filter(r => r.weak).length;
  const notes: string[] = [];
  if (abst) notes.push(`<li class="abstain">${abst} s withheld: ${esc(R.find(r => r.abstain)!.reason ?? '')}.</li>`);
  if (warn) notes.push(`<li>${warn} s where at least half of eligible rounds are unresolved.</li>`);
  if (weak) notes.push(`<li>${weak} s after 0:40, where the out-of-sample check found no skill. Shown faded.</li>`);
  const pn = p.patch_notes?.at(-1);
  if (pn) { const stale = staleRounds(S.rounds, pn.patch).length;
    if (stale) notes.push(`<li class="warnline"><b>Evidence freshness.</b> ${stale} of ${S.rounds.length} rounds predate patch ${esc(pn.patch)} (${esc(pn.status ?? 'recorded change')}: ${esc(pn.change)}). Possible relevance only: utility timings in those rounds may not repeat. <a href="#" id="freshLink">Use only newer rounds</a></li>`); }

  el.innerHTML = `${head}${tendencyCard(pl)}${big}${sensitivity}<ul class="players">${players}</ul>${notes.length ? `<ul class="notes">${notes.join('')}</ul>` : ''}<button id="brief">Download preparation brief</button>
    <details class="model" id="modelDetails"${modelOpen ? ' open' : ''}><summary>Model details: first-contact estimate</summary>${curve}</details>`;
  byId('brief').onclick = () => {
    const dataLabel = p.mode === 'synthetic' ? 'Synthetic demonstration data' : 'Restricted GRID data · local use only';
    const dates = S.rounds.map(r => r.date).filter(Boolean).sort();
    const schedule = pl.routes.filter(r => r.pts.length >= 2).map(r =>
      r.name + ' · ' + r.pts.map((point, i) =>
        fmt(arrival(r, i)) + ' at (' + Math.round(point.x) + ', ' + Math.round(point.y) + ')' +
        (point.hold ? ' hold ' + point.hold + 's' : '')).join(' → '));
    const examples = (['supports', 'contradicts', 'unclear'] as const).flatMap(kind => {
      const match = A.ev.find(e => e.kind === kind);
      return match ? [kindLabel(kind) + ': vs ' + match.round.vs + ' · ' + match.round.date + ' · round ' + match.round.round + (kind === 'contradicts' ? ' (' + match.safeSec + ' of ' + match.routeSec + ' route seconds fully observed)' : '')] : [];
    });
    const alternate = cmpPlan(), pair = S.cmp;
    const comparison = alternate && pair ? [
      'Compared with ' + alternate.name + ' through ' + fmt(pair.horizon) + '. ' + pair.rounds.length +
      ' paired rounds. Only primary caught: ' + pair.onlyA + '. Only alternate caught: ' + pair.onlyB + '. The others had no exposure in the observed moments, judged only on seconds where every defender was observed (median ' + medObs(pair) + ' per round).'
    ] : [];
    const body = [pl.name, dataLabel, el.querySelector('.eyebrow')!.textContent,
      'Evidence dates: ' + dates[0] + ' to ' + dates.at(-1),
      'Waypoint schedule (map coordinates, cm)\n' + schedule.join('\n'),
      'Filters: recency=' + S.filters.recency + ', outcome=' + S.filters.outcome + ', newer patch only=' + S.filters.fresh,
      ...Array.from(el.querySelectorAll('.big, p, .coverage-title, .players li, .notes li'), node => node.textContent),
      briefSummary(caughtObs, clean, S.rounds.length - caughtObs - clean),
      ...examples, ...comparison,
      'Historical exposure describes defender positions during other attacks. It cannot establish whether this plan will win.'
    ].join('\n\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'dry-run-preparation.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const details = byId<HTMLDetailsElement>('modelDetails');
  const paint = () => { if (last && details.open) drawCurve(byId<HTMLCanvasElement>('curveA'), [{ c: A.curve, color: '#4aa8ff', label: pl.name }]); };
  details.ontoggle = () => { modelOpen = details.open; paint(); };
  paint();
  const fl = document.getElementById('freshLink'); if (fl) fl.onclick = e => { e.preventDefault(); freshBox.checked = true; S.filters.fresh = true; recompute(); showPanel('evidence'); };
}

// ================= Evidence panel =================
function renderEvidence() {
  const ol = byId('evidence'); ol.innerHTML = '';
  const ev = S.A?.ev ?? [];
  const n = (k: Ev['kind']) => ev.filter(e => e.kind === k).length;
  byId('cSup').textContent = ev.length ? String(n('supports')) : ''; byId('cCon').textContent = ev.length ? String(n('contradicts')) : ''; byId('cUnc').textContent = ev.length ? String(n('unclear')) : '';
  byId('evCount').textContent = ev.length ? String(ev.length) : '';
  byId('evSummary').textContent = S.pack ? `Showing ${S.rounds.length} of ${S.pack.history.length} defensive rounds (${dateSpan(S.rounds)}).` : '';
  if (!S.A) { ol.innerHTML = `<li class="empty">${S.rounds.length < (S.pack?.min_rounds ?? 0) ? 'Too few rounds match the filters.' : 'Draw a route to see the rounds behind every number.'}</li>`; byId('roundDetail').hidden = true; return; }
  const pn = S.pack!.patch_notes?.at(-1), stale = new Set(pn ? staleRounds(S.rounds, pn.patch) : []);
  byId('evTabNote').textContent = TAB_NOTES[S.evTab as keyof typeof TAB_NOTES];
  const list = ev.filter(e => e.kind === S.evTab).sort((a, b) => (a.first?.s ?? 999) - (b.first?.s ?? 999) || b.round.date.localeCompare(a.round.date));
  if (!list.length) ol.innerHTML = `<li class="empty">No rounds in this group.</li>`;
  for (const e of list.slice(0, 80)) {
    const h = e.round, li = document.createElement('li'), d = e.first ? h.defenders[e.first.who] : null;
    const line = e.kind === 'supports' ? `Seen at ${fmt(e.first!.s)} by ${esc(d?.agent || 'a defender')} <span class="muted">(${esc(d?.role ?? '')})</span>`
      : e.kind === 'contradicts' ? noExposureLine(e.safeSec, e.routeSec, e.endedSec, fmt(h.until)) : unclearLine(e.unknownSec, e.safeSec, e.routeSec);
    li.innerHTML = `<div class="t">${line}</div><div class="m">vs ${esc(h.vs)} · ${esc(h.event)} · ${h.date} · patch ${esc(h.patch || '?')} · ${h.won ? 'they won' : 'they lost'}${h.setup ? ` · ${esc(h.setup)}` : ''}${stale.has(e.index) ? ' · <span class="stale">pre-' + esc(pn!.patch) + '</span>' : ''}</div>`;
    if (e.index === S.focus) { li.classList.add('on'); requestAnimationFrame(() => {
      const top = li.offsetTop - ol.offsetTop;
      if (top < ol.scrollTop || top + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = top - 8;
    }); }
    li.tabIndex = 0;
    li.onclick = () => focusRound(e.index, e.first?.s);
    li.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); li.click(); byId('evidence').querySelector<HTMLElement>('li.on')?.focus(); } };
    ol.appendChild(li);
  }
  renderDetail();
}
function focusRound(i: number, at?: number) {
  S.focus = S.focus === i ? -1 : i; if (S.focus >= 0 && at !== undefined) setT(at);
  const h = S.rounds[S.focus]; byId('focus').textContent = h ? `Replaying one round: vs ${h.vs}, ${h.date} (Esc to exit)` : '';
  renderEvidence(); draw();
}
function renderDetail() {
  const box = byId('roundDetail'), h = S.rounds[S.focus]; if (!h || !S.A) { box.hidden = true; return; }
  const e = S.A.ev[S.focus], w = 100 / Math.max(h.until, S.A.end, 1);
  const mark = (s: number | null | undefined, cls: string, label: string) => s == null ? '' : `<span class="mk ${cls}" style="left:${Math.min(100, s * w)}%" title="${label} ${fmt(s)}"></span>`;
  box.hidden = false;
  box.innerHTML = `<div class="sub-h">Round timeline</div><div class="track">${mark(e.first?.s, 'exp', 'route first exposed')}${mark(h.contact, 'con', 'their first real fight')}${mark(h.plant, 'pla', 'spike planted')}</div>
    <div class="small muted"><span class="dot exp"></span>your route exposed ${e.first ? fmt(e.first.s) : '—'} · <span class="dot con"></span>first real fight ${h.contact != null ? fmt(h.contact) : 'none'} · <span class="dot pla"></span>plant ${h.plant != null ? fmt(h.plant) : 'none'} · ${h.won ? 'they won' : 'they lost'}</div>
    <div class="small muted">Their defenders in this round reacted to a different attack. The marker shows where they already were, not how they would respond to yours.</div>`;
}

// ================= Compare panel =================
let cmpSnap: { key: string; horizon: number; sightedA: number; sightedB: number; note: string } | null = null;
function renderCompare() {
  const el = byId('panel-compare'), A = S.A, B = S.B, c = S.cmp, a = plan(), b = cmpPlan();
  if (!b) {
    const others = S.plans.filter(x => x.id !== S.planId);
    el.innerHTML = `<div class="big">Pick a second plan to compare</div><p>Both plans are tested on the <i>same</i> historical rounds, over the same time window. Choose Plan B:</p>
      ${others.length ? `<div class="presets">${others.map(x => `<button data-cmp="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      <p class="small muted">${others.length ? 'Or press' : 'Press'} <b>Duplicate</b> at the top and edit the copy: the comparison starts automatically.</p>`;
    el.querySelectorAll<HTMLButtonElement>('[data-cmp]').forEach(btn => (btn.onclick = () => { S.cmpId = btn.dataset.cmp!; renderPlanControls(); recompute(); }));
    return;
  }
  if (!A || !B || !c) { el.innerHTML = `<div class="big abstain">Nothing to compare yet</div><p>Both plans need a route with at least two waypoints.</p>`; return; }
  const shareAt = (E: Eval) => { const r = E.combined.filter(x => x.s <= c.horizon && x.share !== null && !x.abstain); return r.length ? Math.max(...r.map(x => x.share!)) : null; };
  const pa = shareAt(A), pb = shareAt(B);
  const verdict = c.verdict === 'A safer' ? `<b style="color:#4aa8ff">${esc(a.name)}</b> was caught less often` : c.verdict === 'B safer' ? `<b style="color:#ffb547">${esc(b.name)}</b> was caught less often`
    : c.verdict === 'no detectable difference' ? 'No detectable difference' : 'Not enough shared evidence';
  const total = c.both + c.onlyA + c.onlyB + c.neither, sightedA = c.both + c.onlyA, sightedB = c.both + c.onlyB;
  const key = `${S.packPath}|${a.id}|${b.id}`, prev = cmpSnap?.key === key ? cmpSnap : null;
  let note = prev?.note ?? '';
  if (prev && (prev.horizon !== c.horizon || prev.sightedA !== sightedA || prev.sightedB !== sightedB)) {
    const parts: string[] = [];
    if (prev.horizon !== c.horizon) parts.push(`the shared window moved from 0:00–${fmt(prev.horizon)} to 0:00–${fmt(c.horizon)}`);
    if (prev.sightedA !== sightedA) parts.push(`${esc(a.name)} sighted in ${prev.sightedA} → ${sightedA} rounds`);
    if (prev.sightedB !== sightedB) parts.push(`${esc(b.name)} sighted in ${prev.sightedB} → ${sightedB} rounds`);
    note = `<div class="changed"><b>Changed by your last edit:</b> ${parts.join('; ')}.${prev.horizon !== c.horizon ? ` Both plans are always cut to the same window (the end of the shorter plan, at most ${fmt(DEFAULT_ABSTAIN.weakAfter - 1)}), so changing one plan's timing can move the other plan's counts without changing its route.` : ''}</div>`;
  }
  cmpSnap = { key, horizon: c.horizon, sightedA, sightedB, note };
  el.innerHTML = `<div class="eyebrow">Same ${total} rounds · same 0:00–${fmt(c.horizon)} window for both plans</div>
    <div class="big">${verdict}</div>
    <p class="window">Compared over the same <b>0:00–${fmt(c.horizon)}</b> window.</p>${note}
    <div class="sub-h">Exposure per second (share of observed rounds)</div><canvas id="curveAB" class="curve"></canvas>
    <div class="legend2"><span><i style="background:#4aa8ff"></i>${esc(a.name)}: sighted in ${sightedA} of ${total} rounds by ${fmt(c.horizon)}${pa !== null ? `, peak exposure ${pct(pa)}` : ''}</span><span><i style="background:#ffb547"></i>${esc(b.name)}: sighted in ${sightedB} of ${total} rounds by ${fmt(c.horizon)}${pb !== null ? `, peak ${pct(pb)}` : ''}</span></div>
    <table class="cmp"><tr><th></th><th>${esc(b.name)} caught</th><th>${esc(b.name)}: ${NO_EXPOSURE.toLowerCase()}</th></tr>
      <tr><th>${esc(a.name)} caught</th><td>${c.both}</td><td class="disc">${c.onlyA}</td></tr>
      <tr><th>${esc(a.name)}: ${NO_EXPOSURE.toLowerCase()}</th><td class="disc">${c.onlyB}</td><td>${c.neither}</td></tr></table>
    <p class="small">Both plans are judged at the same moments of the same rounds, only where every defender is observed, so blind spots hide both equally. “${NO_EXPOSURE}” means no exposure in those fully observed moments only (median ${medObs(c)} per compared round, at least 3 required), not that the whole window was clear. Exact McNemar test on the ${c.onlyA + c.onlyB} rounds where they disagree: p = ${c.pValue < 0.001 ? '< 0.001' : c.pValue.toFixed(3)}. One horizon (${fmt(c.horizon)}), one test. ${c.excluded} rounds had fewer than 3 fully observed moments and were left out.</p>
    <p class="small muted">This compares what their defenders were already doing in past rounds. It is not a causal effect: they were reacting to other attacks.</p>
    <div class="sub-h">Rounds where the plans disagree</div><ol class="evidence" id="discList"></ol>`;
  const horizon = c.horizon;
  function segments(evaluation: Eval, color: string, label: string) {
    const runs: { c: CurvePoint[]; color: string; label: string }[] = [];
    for (const point of evaluation.combined.slice(0, horizon + 1)) {
      if (point.abstain || point.share === null || point.lo === null || point.hi === null) continue;
      if (runs.at(-1)?.c.at(-1)?.s !== point.s - 1) runs.push({ c: [], color, label });
      runs.at(-1)!.c.push({ s: point.s, caught: point.share, lo: point.lo, hi: point.hi });
    }
    return runs;
  }
  drawCurve(byId<HTMLCanvasElement>('curveAB'), [...segments(A, '#4aa8ff', a.name), ...segments(B, '#ffb547', b.name)]);
  const dl = byId('discList');
  const disc = c.rounds.filter(r => r.a !== r.b);
  if (!disc.length) dl.innerHTML = '<li class="empty">The plans agree on every compared round.</li>';
  for (const r of disc.slice(0, 40)) { const h = S.rounds[r.index], li = document.createElement('li');
    li.innerHTML = `<div class="t">${r.a === 'caught' ? `${esc(a.name)} caught at ${fmt(r.aAt!)}, ${esc(b.name)} ${compareOutcome(false, r.observed)}` : `${esc(b.name)} caught at ${fmt(r.bAt!)}, ${esc(a.name)} ${compareOutcome(false, r.observed)}`}</div><div class="m">vs ${esc(h.vs)} · ${h.date} · ${h.won ? 'they won' : 'they lost'}</div>`;
    li.onclick = () => { focusRound(r.index, (r.aAt ?? r.bAt ?? 0)); }; dl.appendChild(li); }
}

// ================= Self-scout panel =================
function renderSelf() {
  const el = byId('panel-self'), p = S.pack!;
  if (!p.own?.rounds.length) { el.innerHTML = '<div class="big">No own rounds in this pack</div>'; return; }
  if (!S.own) S.own = p.own.rounds.map(o => scoutOwn(p, S.vis, o));
  const R = S.own, ev = R.filter(r => r.peak !== null), fl = ev.filter(r => r.flag !== null);
  const med = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : null);
  const mf = med(fl.map(r => r.flag!));
  const kind = (k: string) => ev.filter(r => r.contactKind === k);
  const rate = (xs: OwnResult[], f: (r: OwnResult) => boolean | null) => { const v = xs.map(f).filter((b): b is boolean => b !== null); return v.length ? `${v.filter(Boolean).length}/${v.length}` : '—'; };
  const exp = kind('expected'), sur = kind('surprise'), unk = kind('unknown');
  el.innerHTML = `<div class="eyebrow">${esc(p.own.team)}'s last ${R.length} attack rounds on ${esc(p.map.name)} vs ${esc(p.team.name)}'s history</div>
    <div class="big">${fl.length} of ${ev.length} would have been flagged</div>
    <p>${mf !== null ? `Median flag at <b>${fmt(mf)}</b>, before the real first fight. ` : ''}Each of your rounds is replayed exactly as recorded against ${esc(p.team.name)}'s defensive rounds from <i>other</i> series, which can include later matches. ${R.length - ev.length} rounds had no usable estimate.</p>
    <table class="cmp"><tr><th>First real fight came from…</th><th>Rounds</th><th>Opening duel won</th><th>Round won</th></tr>
      <tr><th>a spot their history shows as watched</th><td>${exp.length}</td><td>${rate(exp, r => r.round.opening)}</td><td>${rate(exp, r => r.round.won)}</td></tr>
      <tr><th>a spot their history does not show</th><td>${sur.length}</td><td>${rate(sur, r => r.round.opening)}</td><td>${rate(sur, r => r.round.won)}</td></tr>
      <tr><th>no usable estimate at the first fight</th><td>${unk.length}</td><td>${rate(unk, r => r.round.opening)}</td><td>${rate(unk, r => r.round.won)}</td></tr>
      <tr class="total"><th>All rounds with an estimate</th><td>${exp.length + sur.length + unk.length}</td><td></td><td></td></tr></table>
    <p class="small muted">Descriptive counts from a small sample, not a test. ${p.mode === 'synthetic' ? 'Synthetic data: this illustrates the workflow only.' : 'In the offline Cloud9 analysis the expected-versus-surprise split was not significant, and its direction reversed under a time-ordered check (docs/INSIGHT_C9.md).'} Use it to pick rounds for VOD review.</p>
    <div class="sub-h">Your rounds (earliest flag first) · click to show · load to edit</div><ol class="evidence" id="ownList"></ol>`;
  const ol = byId('ownList');
  const order = R.map((r, i) => ({ r, i })).sort((a, b) => (a.r.flag ?? 999) - (b.r.flag ?? 999));
  for (const { r, i } of order) {
    const o = r.round, li = document.createElement('li');
    const tag = r.contactKind === 'surprise' ? '<span class="tagp sur">surprise</span>' : r.contactKind === 'expected' ? '<span class="tagp exp">expected</span>' : '';
    const head = !r.results.length ? 'Not enough opponent history' : r.peak === null ? 'Insufficient observed positions' : r.flag !== null ? `Flagged at ${fmt(r.flag)} (${pct(r.flagShare!)})` : `Never above 50% (peak ${pct(r.peak)})`;
    li.innerHTML = `<div class="t">${head} ${tag}</div><div class="m">vs ${esc(o.vs)} · ${o.date} · first fight ${o.contact !== null ? fmt(o.contact) : '—'} · opening ${o.opening === null ? '—' : o.opening ? 'won' : 'lost'} · round ${o.won ? 'won' : 'lost'}${o.style ? ` · ${esc(o.style)}` : ''}</div>
      <button class="load" data-i="${i}">Load as plan</button>`;
    if (i === S.ownSel) li.classList.add('on');
    li.onclick = ev => {
      if ((ev.target as HTMLElement).classList.contains('load')) { loadOwn(i); return; }
      S.ownSel = S.ownSel === i ? -1 : i; if (S.ownSel >= 0) setT(r.flag ?? o.contact ?? 0); renderSelf(); draw();
    };
    ol.appendChild(li);
  }
}
function loadOwn(i: number) {
  const r = S.own![i], o = r.round;
  mutate(() => { const pl = roundToPlan(o, `${S.pack!.own!.team} vs ${o.vs} ${o.date} R${o.round}`); S.plans.push(pl); S.planId = pl.id; S.active = 0; S.sel = null; renderPlanControls(); });
  toast('Loaded as an editable plan — drag waypoints to rehearse a change'); showPanel('read');
}

// ================= panels, filters, timeline =================
function showPanel(name: string) {
  S.panel = name; document.querySelectorAll<HTMLButtonElement>('.tabs.main button').forEach(b => {
    b.classList.toggle('on', b.dataset.panel === name);
    b.setAttribute('aria-selected', String(b.dataset.panel === name));
  });
  for (const p of ['scout', 'read', 'evidence', 'compare', 'self']) byId(`panel-${p}`).hidden = p !== name;
  if (name === 'scout') renderScout(); if (name === 'read') renderRead(); if (name === 'compare') renderCompare(); if (name === 'self') renderSelf();
  draw();
}
const tabs = [...document.querySelectorAll<HTMLButtonElement>('.tabs.main button')];
for (const tab of tabs) {
  tab.onclick = () => showPanel(tab.dataset.panel!);
  tab.onkeydown = event => {
    const visible = tabs.filter(button => !button.hidden);
    const i = visible.indexOf(tab);
    const target = event.key === 'Home' ? visible[0] : event.key === 'End' ? visible.at(-1)
      : event.key === 'ArrowRight' ? visible[(i + 1) % visible.length]
      : event.key === 'ArrowLeft' ? visible[(i + visible.length - 1) % visible.length] : undefined;
    if (!target) return;
    event.preventDefault(); event.stopPropagation();
    target.click(); target.focus();
  };
}
document.querySelectorAll<HTMLButtonElement>('.tabs.sub button').forEach(b => (b.onclick = () => {
  document.querySelectorAll('.tabs.sub button').forEach(x => x.classList.remove('on')); b.classList.add('on'); S.evTab = b.dataset.ev as Ev['kind']; renderEvidence();
}));
byId<HTMLSelectElement>('fRecency').onchange = e => { S.filters.recency = (e.target as HTMLSelectElement).value; S.focus = -1; recompute(); };
byId<HTMLSelectElement>('fOutcome').onchange = e => { S.filters.outcome = (e.target as HTMLSelectElement).value; S.focus = -1; recompute(); };
freshBox.onchange = e => { S.filters.fresh = (e.target as HTMLInputElement).checked; S.focus = -1; recompute(); };
function setT(s: number) { S.t = Math.max(0, Math.min(Number(scrub.max), Math.round(s))); scrub.value = String(S.t); byId('clock').textContent = fmt(S.t); draw(); }
scrub.oninput = () => setT(Number(scrub.value));
let playback = 0;
function stopPlay() {
  window.clearInterval(playback);
  S.playing = false;
  playBtn.textContent = '▶';
  playBtn.setAttribute('aria-label', 'Play');
}
function playTo(end: number, loop: boolean) {
  stopPlay();
  S.playing = true;
  playBtn.textContent = '❚❚';
  playBtn.setAttribute('aria-label', 'Pause');
  playback = window.setInterval(() => {
    if (S.t < end) setT(S.t + 1);
    else if (loop) setT(0);
    else stopPlay();
  }, 220);
}
playBtn.onclick = () => S.playing ? stopPlay() : playTo(Number(scrub.max), true);
byId('helpBtn').onclick = () => { helpDlg.hidden = false; byId('helpClose').focus(); };
byId('helpClose').onclick = () => { helpDlg.hidden = true; byId('helpBtn').focus(); };

const zoomMap = (factor: number, at?: readonly [number, number]) => {
  const { w, h } = view();
  camera.zoomAt(factor, at?.[0] ?? w / 2, at?.[1] ?? h / 2, w, h);
  draw();
};
byId('zoomIn').onclick = () => zoomMap(1.25);
byId('zoomOut').onclick = () => zoomMap(.8);
byId('resetView').onclick = () => { camera.reset(); draw(); };
mapCv.addEventListener('wheel', e => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault(); zoomMap(e.deltaY < 0 ? 1.12 : 1 / 1.12, evPos(e));
}, { passive: false });
byId('density').onclick = () => { density = !density; byId('density').setAttribute('aria-pressed', String(density)); draw(); };
byId('lines').onclick = () => { links = !links; byId('lines').setAttribute('aria-pressed', String(links)); draw(); };

function expandMap() {
  const expanded = document.querySelector('.stage')!.classList.toggle('expanded');
  byId('mapFull').setAttribute('aria-pressed', String(expanded));
  byId('mapFull').textContent = expanded ? 'Collapse' : 'Expand';
  draw();
}
byId('mapFull').onclick = expandMap;
byId('encounter').onclick = () => {
  const warning = firstWarning();
  if (!warning) return;
  stopPlay(); setT(warning.s);
  showPanel('evidence');
  document.querySelector<HTMLButtonElement>('[data-ev="supports"]')!.click();
  const index = warning.perRound.findIndex(round => round.status === 1);
  if (index >= 0 && index !== S.focus) focusRound(index, warning.s);
};
chartCv.onclick = e => {
  const x = e.clientX - chartCv.getBoundingClientRect().left;
  setT((x - 40) / (chartCv.clientWidth - 50) * (chartSeconds() - 1));
};
mapCv.onblur = () => { cursor = null; draw(); };
mapCv.onkeydown = e => {
  if (!S.pack) return;
  if (e.key === '+' || e.key === '=') zoomMap(1.25);
  else if (e.key === '-') zoomMap(.8);
  else if (e.key === 'Enter') {
    if (!cursor) cursor = view().toWorld(mapCv.clientWidth / 2, mapCv.clientHeight / 2);
    else {
      const [x, y] = cursor;
      mutate(() => {
        const route = plan().routes[S.active];
        route.pts.push({ x, y, hold: 0 });
        S.sel = { r: S.active, i: route.pts.length - 1 };
      });
    }
    draw();
  } else if (cursor && e.key.startsWith('Arrow')) {
    const step = CELL * (e.shiftKey ? 4 : 1);
    cursor[0] += e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    cursor[1] += e.key === 'ArrowDown' ? -step : e.key === 'ArrowUp' ? step : 0;
    draw();
  } else return;
  e.preventDefault(); e.stopPropagation();
};

let running = false;
async function stressTest() {
  if (running || !S.pack || !plan().routes.some(r => r.pts.length >= 2)) return;
  running = true; stopPlay();
  const controls = document.querySelector<HTMLElement>('.controls')!;
  const stage = document.querySelector<HTMLElement>('.stage')!;
  controls.inert = stage.inert = true;
  byId('runStatus').textContent = 'Checking historical rounds…';
  byId('runStatus').classList.add('processing');
  try {
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    S.focus = -1; byId('focus').textContent = '';
    recompute(); showPanel('read');
    const warning = firstWarning();
    byId('runStatus').textContent = S.A ? 'Stress test complete' : 'Insufficient evidence';
    setT(warning?.s ?? 0);   // park the playhead on the first warning; never auto-play while the result is being read
  } finally {
    running = false; controls.inert = stage.inert = false;
    byId('runStatus').classList.remove('processing');
  }
}
byId('stress').onclick = () => void stressTest();

const demoSteps = [
  ['Step 1 of 5 · Next runs the opening against 48 synthetic defensive rounds. Afterwards, edit a waypoint or the P1 start delay and watch the result change.', 'Next ▸'],
  ['Step 2 of 5 · Next opens the Evidence tab on a round where the route was first seen. Caught, No exposure seen and Unclear show where the evidence differs.', 'Next ▸'],
  ['Step 3 of 5 · Next compares this opening with a slower one over the same rounds.', 'Next ▸'],
  ['Step 4 of 5 · Next replays one historical round where one plan was caught and the other passed.', 'Next ▸'],
  ['Step 5 of 5 · Last: download the one-page preparation brief. It lives on the Stress test tab, under the result.', 'Download brief'],
] as const;
let guideStep = 0;
function renderGuide() {
  const [instruction, label] = demoSteps[guideStep];
  byId('guideText').textContent = instruction;
  byId('guideNext').textContent = label;
}
byId('demo').onclick = async () => {
  const select = byId<HTMLSelectElement>('pack');
  const scenario = 'synthetic/synthetic_0.json';
  if (![...select.options].some(option => option.value === scenario)) return;
  select.value = scenario;
  if (S.packPath !== scenario) await loadPack(scenario);
  if (S.packPath !== scenario) return;
  stopPlay(); camera.reset(); S.focus = -1; byId('focus').textContent = '';
  // Fresh presets are isolated from the user's saved plans until explicitly edited.
  const opening = S.plans.find(p => p.id === guidePlans?.opening)
    ?? clonePlan(SYNTHETIC_PRESETS[0], 'Demo · A long-lane rush');
  const alternate = S.plans.find(p => p.id === guidePlans?.alternate)
    ?? clonePlan(SYNTHETIC_PRESETS[2], 'Demo · B slow default');
  if (!S.plans.includes(opening)) S.plans.push(opening);
  if (!S.plans.includes(alternate)) S.plans.push(alternate);
  S.planId = opening.id; S.cmpId = ''; S.active = 0; S.sel = null;
  guidePlans = { opening: opening.id, alternate: alternate.id };
  S.filters = { recency: 'all', outcome: 'all', fresh: false };
  byId<HTMLSelectElement>('fRecency').value = byId<HTMLSelectElement>('fOutcome').value = 'all';
  freshBox.checked = false; renderPlanControls(); recompute(); setT(0); showPanel('read');
  guideStep = 0; renderGuide(); byId('guide').hidden = false;
  byId('guideNext').focus();
};
let guidePlans: { opening: string; alternate: string } | null = null;
byId('guideClose').onclick = () => { byId('guide').hidden = true; byId('demo').focus(); };
byId('guideNext').onclick = async () => {
  if (running) return;
  if (guideStep === 0) await stressTest();
  else if (guideStep === 1) {
    byId('encounter').click();
    showPanel('evidence');
  } else if (guideStep === 2) {
    S.focus = -1; byId('focus').textContent = '';
    if (guidePlans && S.plans.some(p => p.id === guidePlans!.alternate)) S.cmpId = guidePlans.alternate;
    renderPlanControls(); recompute(); showPanel('compare');
  } else if (guideStep === 3) {
    const disagreement = S.cmp?.rounds.find(round => round.a !== round.b);
    if (disagreement && disagreement.index !== S.focus) {
      focusRound(disagreement.index, disagreement.aAt ?? disagreement.bAt ?? 0);
    } else if (!disagreement) {
      toast('No disagreement with the current plans and filters');
    }
  } else {
    showPanel('read');
    const brief = document.getElementById('brief');
    if (brief) { brief.classList.add('pulse'); brief.click(); toast('Brief saved as dry-run-preparation.txt. Edit either plan on the map and the numbers update.'); }
    byId('guideClose').click(); return;
  }
  guideStep++;
  renderGuide();
};

window.addEventListener('keydown', e => {
  if (running || !S.pack) return;
  if (e.key === 'Escape' && byId('mapFull').getAttribute('aria-pressed') === 'true') { expandMap(); byId('mapFull').focus(); return; }
  const tag = (e.target as HTMLElement).tagName; if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undoRedo(e.shiftKey); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); undoRedo(true); return; }
  if (mod) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { if (S.sel) { const sel = S.sel; mutate(() => { plan().routes[sel.r].pts.splice(sel.i, 1); S.sel = null; }); e.preventDefault(); } }
  else if (e.key === 'h' || e.key === 'H') holdSel();
  else if (e.key === 'n' || e.key === 'N') addPlayer();
  else if (/^[1-5]$/.test(e.key)) { const i = Number(e.key) - 1; if (i < plan().routes.length) { S.active = i; S.sel = null; renderRouteBar(); draw(); } }
  else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); playBtn.click(); }
  else if (e.key === 'ArrowRight') setT(S.t + (e.shiftKey ? 5 : 1));
  else if (e.key === 'ArrowLeft') setT(S.t - (e.shiftKey ? 5 : 1));
  else if (e.key === '?') helpDlg.hidden = !helpDlg.hidden;
  else if (e.key === 'Escape') { helpDlg.hidden = true; S.sel = null; if (S.focus >= 0) focusRound(S.focus); else draw(); }
});
window.addEventListener('resize', () => { S.floor = null; draw(); if (!S.pack) return; if (S.panel === 'scout') renderScout(); if (S.panel === 'read') renderRead(); if (S.panel === 'compare') renderCompare(); });
window.addEventListener('error', ev => toast(`Something went wrong: ${ev.message}`));
window.addEventListener('hashchange', () => {
  const sel = byId<HTMLSelectElement>('pack');
  let want: string;
  try { want = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  if (want !== S.packPath && [...sel.options].some(o => o.value === want)) { sel.value = want; void loadPack(want); }
});
void loadIndex();
fetch('./links.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then((l: { video?: string } | null) => {
  if (l?.video && /^https:\/\//.test(l.video)) { const a = byId<HTMLAnchorElement>('linkVideo'); a.href = l.video; a.hidden = false; }
}).catch(() => { /* optional file */ });


// ================= Scout panel: Operator profile and utility spots =================
const hasScouting = (p: Pack) => p.history.some(h => h.util !== undefined);
const KIND_COLOR: Record<Kind, string> = { trap: '#ff6b9a', watch: '#c084fc', smoke: '#94a3b8', recon: '#5fc4ff', flash: '#fde047', other: '#a3a3a3' };

function renderScout() {
  const el = byId('panel-scout'), p = S.pack!;
  if (!hasScouting(p)) { el.innerHTML = '<div class="big">No scouting layers in this pack</div><p>Rebuild it with the current engine to add utility and Operator data.</p>'; return; }
  const R = S.rounds, b = BUCKETS[S.scout.bucket], dates = R.map(r => r.date).sort();
  const patches = [...new Set(R.map(r => r.patch).filter(Boolean))].sort();
  const op = opProfile(R, b);
  S.scout.spots = utilitySpots(R, S.scout.kinds, b);
  const pctOf = (k: number, n: number) => n ? `${Math.round(100 * k / n)}%` : '—';
  const holders = op.holders.slice(0, 4).map(h => `<li><b>${esc(h.name)}</b> <span class="muted">${esc(h.agent)}</span> · ${h.rounds} of ${R.length} rounds</li>`).join('');
  const chips = (Object.keys(KIND_LABEL) as Kind[]).filter(k => k !== 'other').map(k =>
    `<button class="chip-btn ${S.scout.kinds.has(k) ? 'on' : ''}" data-kind="${k}" aria-pressed="${S.scout.kinds.has(k)}"><i style="background:${KIND_COLOR[k]}"></i>${KIND_LABEL[k]}</button>`).join('');
  const buckets = BUCKETS.map((x, i) => `<button class="chip-btn ${i === S.scout.bucket ? 'on' : ''}" data-bucket="${i}" aria-pressed="${i === S.scout.bucket}">${x.name}</button>`).join('');
  const spots = S.scout.spots.slice(0, 8).map((sp, i) => `<li data-spot="${i}" tabindex="0" class="${i === S.scout.spot ? 'on' : ''}">
      <div class="t"><i class="sw" style="background:${KIND_COLOR[sp.kind]}"></i>${esc(abilityLabel(sp.ability))} · <b>${sp.rounds.length} of ${R.length} rounds</b> (${pctOf(sp.rounds.length, R.length)})</div>
      <div class="m">Mostly ${esc(sp.who)} · median ${fmt(sp.medianT)} · ${sp.casts} casts</div></li>`).join('');
  el.innerHTML = `<div class="eyebrow">${esc(p.team.name)} defending ${esc(p.map.name)} · ${R.length} rounds in view</div>
    <p class="small muted">${dates[0] ?? '—'} to ${dates.at(-1) ?? '—'}${patches.length ? ` · patches ${esc(patches.join(', '))}` : ''} · ${p.mode === 'synthetic' ? 'synthetic demo data' : 'GRID data'}</p>
    <div class="scout-buckets" role="group" aria-label="Round time">${buckets}</div>
    <section class="scout-card"><div class="sub-h">Operator</div>
      <div class="big">${op.withOp} of ${op.total} rounds <span class="muted small">(${pctOf(op.withOp, op.total)})</span></div>
      <p class="small">An Operator appeared in their inventory in ${op.withOp} of ${op.total} defensive rounds. Holder positions are shown on the map for ${b.name} (observed in ${op.roundsSeen} rounds). ${op.kills} Operator kills.</p>
      ${holders ? `<ul class="holders">${holders}</ul>` : ''}</section>
    <section class="scout-card"><div class="sub-h">Utility spots · ${b.name}</div>
      <div class="scout-kinds" role="group" aria-label="Utility type">${chips}</div>
      <ol class="evidence spots" id="spotList">${spots || '<li class="empty">No casts of these types in this time window.</li>'}</ol>
      <p class="small muted">Yellow diamonds on the map: where attackers planted against them. Spots group casts within about 5 m. The position is where the ability was cast, with its aim: no feed records where utility lands.</p></section>`;
  el.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(btn => (btn.onclick = () => {
    const k = btn.dataset.kind as Kind; S.scout.kinds.has(k) ? S.scout.kinds.delete(k) : S.scout.kinds.add(k); S.scout.spot = -1; renderScout(); draw();
  }));
  el.querySelectorAll<HTMLButtonElement>('[data-bucket]').forEach(btn => (btn.onclick = () => {
    S.scout.bucket = Number(btn.dataset.bucket); S.scout.spot = -1; setT(BUCKETS[S.scout.bucket].from + 5); renderScout(); draw();
  }));
  el.querySelectorAll<HTMLElement>('[data-spot]').forEach(li => {
    const pick = () => { const i = Number(li.dataset.spot); S.scout.spot = S.scout.spot === i ? -1 : i; renderScout(); draw(); };
    li.onclick = pick; li.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
  });
}

function drawScout(g: CanvasRenderingContext2D, v: ReturnType<typeof view>) {
  const b = BUCKETS[S.scout.bucket];
  // Operator holders: observed positions in the bucket, and Operator kill lines
  for (const q of opProfile(S.rounds, b).positions) {
    const [x, y] = v.toPx(q.x, q.y);
    g.fillStyle = 'rgba(255,170,60,.28)'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(255,170,60,.75)'; g.lineWidth = 1.5;
  for (const h of S.rounds) for (const [t, , x, y, tx, ty] of h.opk ?? []) {
    if (t < b.from || t >= b.to) continue;
    const [x0, y0] = v.toPx(x, y), [x1, y1] = v.toPx(tx, ty);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.fillStyle = '#ffaa3c'; g.beginPath(); g.arc(x0, y0, 3.5, 0, Math.PI * 2); g.fill();
  }
  // where attackers planted against this team: marks the bomb sites on real maps
  g.fillStyle = 'rgba(253,224,71,.5)';
  for (const h of S.rounds) {
    if (!h.plant_xy) continue;
    const [x, y] = v.toPx(h.plant_xy[0], h.plant_xy[1]);
    g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); g.fill();
  }
  // utility casts of the selected kinds, with a short aim tick
  for (const h of S.rounds) for (const [t, , ab, x, y, ax, ay] of h.util ?? []) {
    const k = kindOf(ab); if (t < b.from || t >= b.to || !S.scout.kinds.has(k)) continue;
    const [px, py] = v.toPx(x, y);
    g.strokeStyle = KIND_COLOR[k]; g.globalAlpha = .55; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + ax * 12, py - ay * 12); g.stroke();
    g.fillStyle = KIND_COLOR[k]; g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  }
  // the selected spot, with its round count
  const sp = S.scout.spots[S.scout.spot];
  if (sp) {
    const [x, y] = v.toPx(sp.x, sp.y), r = Math.max(14, 500 * v.sc);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    const text = `${abilityLabel(sp.ability)} · ${sp.rounds.length} of ${S.rounds.length} rounds`;
    g.font = '600 12px ui-sans-serif, system-ui'; const w = g.measureText(text).width + 12;
    g.fillStyle = 'rgba(5,12,20,.9)'; g.fillRect(x - w / 2, y - r - 26, w, 20);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, x, y - r - 12); g.textAlign = 'start';
  }
}

/** The plan checked against their recorded tendencies: Operator holders and placed traps or cameras. */
function tendencyCard(pl: Plan) {
  const p = S.pack!; if (!hasScouting(p)) return '';
  const routes = pl.routes.filter(r => r.pts.length >= 2).map(timed);
  if (!routes.length) return '';
  const t = tendencyCheck(p, S.vis, routes, S.rounds);
  const opLine = t.op.of
    ? `Crosses an Operator holder's line or comes within 8 m of one in <b>${t.op.hit} of ${t.op.of}</b> rounds where they had an Operator${t.op.firstMedian !== null ? ` (median ${fmt(t.op.firstMedian)})` : ''}.`
    : 'They had no Operator in the rounds in view.';
  const trapLine = `Passes within 5 m of a trap or camera they had already placed in <b>${t.trap.hit} of ${t.trap.of}</b> rounds${t.trap.abilities.length ? ` (most often ${esc(abilityLabel(t.trap.abilities[0][0]))})` : ''}.`;
  return `<section class="tendency"><div class="sub-h">Against their tendencies</div><ul><li>${opLine}</li><li>${trapLine}</li></ul></section>`;
}
