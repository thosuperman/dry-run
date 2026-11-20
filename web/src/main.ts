import { CELL, cellXY, evaluate, evidence, Pack, SecondResult, Waypoint } from './model';

type Ev = ReturnType<typeof evidence>[number];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const mapCv = $<HTMLCanvasElement>('map'), chartCv = $<HTMLCanvasElement>('chart');
const scrub = $<HTMLInputElement>('scrub');

const state = {
  pack: null as Pack | null, vis: new Set<number>(), route: [] as Waypoint[], results: [] as SecondResult[], ev: [] as Ev[],
  t: 0, tab: 'supports' as 'supports' | 'contradicts' | 'unclear', focus: -1, playing: false,
  bounds: { minx: 0, miny: 0, maxx: 1, maxy: 1 }, floor: null as HTMLCanvasElement | null,
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const riskColor = (r: SecondResult) => r.abstain || r.share === null ? '#6b7280' : r.share >= 0.5 ? '#ff5a5f' : r.share >= 0.25 ? '#ffb547' : '#3ccf8e';

// ---------- loading ----------
async function loadIndex() {
  const sel = $<HTMLSelectElement>('pack'); sel.innerHTML = '';
  for (const [dir, label] of [['local', 'GRID (local)'], ['synthetic', 'Synthetic']] as const) {
    try {
      const r = await fetch(`./packs/${dir}/index.json`); if (!r.ok) continue;
      const idx = await r.json();
      const g = document.createElement('optgroup'); g.label = label;
      for (const p of idx.packs) { const o = document.createElement('option'); o.value = `${dir}/${p.file}`; o.textContent = `${p.team} · ${p.map} (${p.rounds} rounds)`; g.appendChild(o); }
      sel.appendChild(g);
    } catch { /* pack folder absent */ }
  }
  sel.onchange = () => loadPack(sel.value);
  if (sel.value) await loadPack(sel.value);
}

async function loadPack(path: string) {
  const pack: Pack = await (await fetch(`./packs/${path}`)).json();
  state.pack = pack; state.vis = new Set(pack.vis.pairs); state.route = []; state.focus = -1; state.t = 0;
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const id of pack.map.walk) { const [x, y] = cellXY(id); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  const pad = 4 * CELL; state.bounds = { minx: minx - pad, miny: miny - pad, maxx: maxx + pad, maxy: maxy + pad };
  state.floor = null; scrub.max = String(pack.seconds - 1);
  const chip = $('mode'); chip.textContent = pack.mode === 'synthetic' ? 'SYNTHETIC DEMO' : 'LOCAL GRID DATA · RESTRICTED';
  chip.className = `chip ${pack.mode === 'synthetic' ? 'synthetic' : 'local'}`;
  $('notice').textContent = pack.notice;
  recompute();
}

// ---------- geometry ----------
function view() {
  const r = mapCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const { minx, miny, maxx, maxy } = state.bounds;
  const sc = Math.min(r.width / (maxx - minx), r.height / (maxy - miny));
  const ox = (r.width - (maxx - minx) * sc) / 2, oy = (r.height - (maxy - miny) * sc) / 2;
  return { w: r.width, h: r.height, dpr, sc, toPx: (x: number, y: number): [number, number] => [ox + (x - minx) * sc, r.height - (oy + (y - miny) * sc)],
    toWorld: (px: number, py: number): [number, number] => [minx + (px - ox) / sc, miny + (r.height - py - oy) / sc] };
}

// ---------- compute ----------
function recompute() {
  const p = state.pack; if (!p) return;
  state.results = state.route.length >= 2 ? evaluate(p, state.vis, [state.route]) : [];
  state.ev = state.results.length ? evidence(p, state.results) : [];
  renderSummary(); renderEvidence(); draw();
}

// ---------- drawing ----------
function drawFloor(v: ReturnType<typeof view>) {
  const c = document.createElement('canvas'); c.width = v.w * v.dpr; c.height = v.h * v.dpr;
  const g = c.getContext('2d')!; g.scale(v.dpr, v.dpr); g.fillStyle = '#222c3a';
  const s = CELL * v.sc + 0.6;
  for (const id of state.pack!.map.walk) { const [x, y] = cellXY(id); const [px, py] = v.toPx(x - CELL / 2, y + CELL / 2); g.fillRect(px, py, s, s); }
  state.floor = c;
}

function draw() {
  const v = view(); mapCv.width = v.w * v.dpr; mapCv.height = v.h * v.dpr;
  const g = mapCv.getContext('2d')!; g.scale(v.dpr, v.dpr); g.clearRect(0, 0, v.w, v.h);
  if (!state.pack) return;
  if (!state.floor || state.floor.width !== mapCv.width) drawFloor(v);
  g.drawImage(state.floor!, 0, 0, v.w, v.h);
  const s = state.t, hist = state.pack.history;
  // defenders at time s: all usable rounds (faint) or the focused round
  const idxs = state.focus >= 0 ? [state.focus] : hist.map((_, i) => i);
  const res = state.results[s];
  for (const i of idxs) {
    const h = hist[i]; if (s >= h.until && state.focus < 0) continue;
    const pr = res?.perRound[i];
    for (let k = 0; k < h.defenders.length; k++) {
      const x = h.x[s][k], y = h.y[s][k]; if (x < -1e8) continue;
      const observed = (h.obs[s] >> k) & 1; const [px, py] = v.toPx(x, y);
      g.beginPath(); g.arc(px, py, state.focus >= 0 ? 6 : 3, 0, Math.PI * 2);
      const exposedBy = pr && pr.status === 1 && pr.who === k;
      if (!observed) { g.strokeStyle = 'rgba(160,170,185,.55)'; g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); continue; }
      g.fillStyle = exposedBy ? 'rgba(255,90,95,.95)' : state.focus >= 0 ? 'rgba(74,168,255,.9)' : 'rgba(74,168,255,.28)'; g.fill();
    }
  }
  // route ribbon coloured by risk
  if (state.route.length) {
    g.lineWidth = 6; g.lineCap = 'round';
    for (let i = 1; i < state.results.length; i++) {
      const a = state.results[i - 1], b = state.results[i]; if (isNaN(a.x) || isNaN(b.x)) continue;
      const [x0, y0] = v.toPx(a.x, a.y), [x1, y1] = v.toPx(b.x, b.y);
      g.strokeStyle = riskColor(b); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.lineWidth = 1.5;
    state.route.forEach((w, i) => {
      const [px, py] = v.toPx(w.x, w.y); g.fillStyle = '#e6edf3'; g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8b98a8'; g.font = '11px Inter, sans-serif'; g.fillText(`${i + 1} · ${fmt(w.t)}`, px + 7, py - 7);
    });
    const now = state.results[s];
    if (now && !isNaN(now.x)) { const [px, py] = v.toPx(now.x, now.y); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.stroke(); }
  }
  drawChart();
}

function drawChart() {
  const r = chartCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  chartCv.width = r.width * dpr; chartCv.height = r.height * dpr;
  const g = chartCv.getContext('2d')!; g.scale(dpr, dpr); g.clearRect(0, 0, r.width, r.height);
  const n = state.pack?.seconds ?? 90, L = 36, B = 18, W = r.width - L - 8, H = r.height - B - 6;
  const X = (s: number) => L + (s / (n - 1)) * W, Y = (v: number) => 6 + (1 - v) * H;
  g.strokeStyle = '#263040'; g.fillStyle = '#8b98a8'; g.font = '11px Inter, sans-serif';
  for (const v of [0, .5, 1]) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(L + W, Y(v)); g.stroke(); g.fillText(pct(v), 2, Y(v) + 4); }
  for (let s = 0; s < n; s += 15) g.fillText(fmt(s), X(s) - 10, r.height - 3);
  const R = state.results;
  for (const x of R) {   // unknown share: grey bars
    const tot = x.exposed + x.safe + x.unknown; if (!tot) continue;
    g.fillStyle = 'rgba(107,114,128,.35)'; const u = x.unknown / tot; g.fillRect(X(x.s) - 2, Y(u), 4, Y(0) - Y(u));
  }
  g.fillStyle = 'rgba(74,168,255,.18)';  // Wilson band
  g.beginPath(); let started = false;
  for (const x of R) if (x.lo !== null) { started ? g.lineTo(X(x.s), Y(x.hi!)) : g.moveTo(X(x.s), Y(x.hi!)); started = true; }
  for (const x of [...R].reverse()) if (x.lo !== null) g.lineTo(X(x.s), Y(x.lo));
  g.fill();
  for (let i = 1; i < R.length; i++) {
    const a = R[i - 1], b = R[i]; if (a.share === null || b.share === null) continue;
    g.strokeStyle = riskColor(b); g.lineWidth = 2.5; g.setLineDash(b.abstain ? [3, 3] : []);
    g.beginPath(); g.moveTo(X(a.s), Y(a.share)); g.lineTo(X(b.s), Y(b.share)); g.stroke();
  }
  g.setLineDash([]); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(state.t), 4); g.lineTo(X(state.t), Y(0)); g.stroke();
}

// ---------- side panel ----------
function renderSummary() {
  const el = $('summary'), p = state.pack!;
  if (state.route.length < 2) {
    el.innerHTML = `<div class="muted">Opponent</div><div class="big">${p.team.name} · ${p.map.name}</div>
      <div class="small muted">${p.history.length} defensive rounds on this map. Draw at least two waypoints to rehearse a route.</div>`;
    $('patch').hidden = true; return;
  }
  const R = state.results, firstHot = R.find(r => !r.abstain && r.share !== null && r.share >= 0.5);
  const confident = R.filter(r => !r.abstain && r.share !== null);
  const worst = confident.reduce<SecondResult | null>((m, r) => (!m || r.share! > m.share! ? r : m), null);
  const end = R[R.length - 1], abst = R.filter(r => r.abstain).length;
  const head = firstHot
    ? `<div class="big">Likely seen by ${fmt(firstHot.s)}</div><div>A defender had an established sightline or was within 8 m at that point in <b>${firstHot.exposed} of ${firstHot.exposed + firstHot.safe}</b> fully observed rounds (${pct(firstHot.share!)}, 95% CI ${pct(firstHot.lo!)}–${pct(firstHot.hi!)}).</div>`
    : worst ? `<div class="big">No point above 50%</div><div>Highest exposure ${pct(worst.share!)} at ${fmt(worst.s)} (${worst.exposed} of ${worst.exposed + worst.safe} rounds, CI ${pct(worst.lo!)}–${pct(worst.hi!)}).</div>`
    : `<div class="big abstain">Not enough evidence</div>`;
  const cum = p.calib.w && end.cumulative !== null && !p.calib.synthetic
    ? `<div class="small muted">Calibrated chance of first contact by ${fmt(end.s)}: ${pct(end.cumulative)} (model fitted on earlier matches).</div>` : '';
  el.innerHTML = `<div class="muted">${p.team.name} defending ${p.map.name} · route ${fmt(state.route[0].t)}–${fmt(end.s)}</div>${head}${cum}
    <div class="small ${abst ? 'abstain' : 'muted'}">${abst ? `${abst} of ${R.length} seconds withheld: ${R.find(r => r.abstain)?.reason}. Missing positions are never counted as safe.` : 'Every second of this route has enough observed rounds.'}</div>`;
  const notes = p.patch_notes ?? [];
  if (notes.length) {
    const latest = notes[notes.length - 1];
    const older = p.history.filter(h => h.patch < latest.patch).length;
    $('patch').hidden = older === 0;
    $('patch').innerHTML = `<b>Patch check.</b> ${older} of ${p.history.length} evidence rounds predate ${latest.patch}: ${latest.change}. Timings that depended on it may be stale.`;
  } else $('patch').hidden = true;
}

function renderEvidence() {
  const ol = $('evidence'); ol.innerHTML = '';
  const list = state.ev.filter(e => e.kind === state.tab)
    .sort((a, b) => (a.first?.s ?? 999) - (b.first?.s ?? 999) || b.round.date.localeCompare(a.round.date));
  if (!state.route.length) { ol.innerHTML = '<li class="m">Draw a route to see the rounds behind the numbers.</li>'; return; }
  if (!list.length) { ol.innerHTML = '<li class="m">No rounds in this group.</li>'; return; }
  for (const e of list.slice(0, 60)) {
    const h = e.round, li = document.createElement('li');
    const who = e.first ? h.defenders[e.first.who] : null;
    const line = e.kind === 'supports' ? `Seen at ${fmt(e.first!.s)} by ${who?.agent || 'defender'} (${who?.role})`
      : e.kind === 'contradicts' ? `Route stayed clear; all defenders observed (${e.safeSec} s)` : `${e.unknownSec} s with defenders unobserved`;
    li.innerHTML = `<div class="t">${line}</div><div class="m">vs ${h.vs} · ${h.event} · ${h.date} · patch ${h.patch || '?'} · ${h.won ? 'they won' : 'they lost'}${h.setup ? ' · ' + h.setup : ''}</div>`;
    if (e.index === state.focus) li.classList.add('on');
    li.onclick = () => { state.focus = state.focus === e.index ? -1 : e.index; if (e.first) setT(e.first.s); $('focus').textContent = state.focus >= 0 ? `Showing one round: vs ${h.vs}, ${h.date}` : ''; renderEvidence(); draw(); };
    ol.appendChild(li);
  }
}

// ---------- interaction ----------
function setT(s: number) { state.t = Math.max(0, Math.min(Number(scrub.max), Math.round(s))); scrub.value = String(state.t); $('clock').textContent = fmt(state.t); draw(); }
mapCv.addEventListener('click', ev => {
  if (!state.pack) return;
  const v = view(), r = mapCv.getBoundingClientRect(); const [x, y] = v.toWorld(ev.clientX - r.left, ev.clientY - r.top);
  const speed = Number(($('speed') as HTMLSelectElement).value);
  const last = state.route[state.route.length - 1];
  const t = last ? last.t + Math.hypot(x - last.x, y - last.y) / speed : Number(($('start') as HTMLInputElement).value);
  state.route.push({ x, y, t }); recompute();
});
$('hold').onclick = () => { const l = state.route[state.route.length - 1]; if (l) { state.route.push({ ...l, t: l.t + 3 }); recompute(); } };
$('undo').onclick = () => { state.route.pop(); recompute(); };
$('clear').onclick = () => { state.route = []; state.focus = -1; $('focus').textContent = ''; recompute(); };
$('start').onchange = () => { const s0 = Number(($('start') as HTMLInputElement).value); if (state.route.length) { const d = s0 - state.route[0].t; state.route.forEach(w => (w.t += d)); recompute(); } };
scrub.oninput = () => setT(Number(scrub.value));
document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach(b => (b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.remove('on')); b.classList.add('on');
  state.tab = b.dataset.tab as typeof state.tab; renderEvidence();
}));
$('play').onclick = () => {
  state.playing = !state.playing; $('play').textContent = state.playing ? '❚❚' : '▶';
  const tick = () => { if (!state.playing) return; setT(state.t >= Number(scrub.max) ? 0 : state.t + 1); setTimeout(tick, 250); };
  tick();
};
window.addEventListener('resize', () => { state.floor = null; draw(); });
loadIndex();
