// Records the demo video's picture: the real production build (synthetic data) driven through each scene,
// captured with the Chromium screencast (one JPEG per rendered frame, with its timestamp).
//   node tools/video/capture.mjs OUT_DIR TTS_DIR
// Expects web/dist to be built. Writes OUT_DIR/frames/*.jpg, OUT_DIR/frames.json and OUT_DIR/timeline.json.
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const require = createRequire(join(ROOT, 'web/package.json'));
const { chromium } = require('@playwright/test');
const [OUT, TTS] = process.argv.slice(2);
const script = JSON.parse(readFileSync(process.env.VIDEO_SCRIPT, 'utf8'));   // written by make-real.sh outside the repo
const AUDIO_DELAY = 0.5;                                     // narration starts this long after each scene cut
const LENGTH = { hook: 10, intro: 17, operator: 21, utility: 17, build: 17, stress: 19, evidence: 15, compare: 15, results: 19, jetbrains: 14, close: 9 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const duration = f => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

// Caption chunks: whole sentences grouped to at most ~96 characters, timed in proportion to their length.
function captions(text, speech) {
  const sentences = text.match(/[^.!?]+[.!?]+/g).map(s => s.trim());
  const chunks = [];
  for (const s of sentences) {
    if (chunks.length && (chunks.at(-1) + ' ' + s).length <= 96) chunks[chunks.length - 1] += ' ' + s; else chunks.push(s);
  }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  let t = AUDIO_DELAY;
  return chunks.map(c => { const at = t; t += speech * c.length / total; return [Number(at.toFixed(2)), c, Number(t.toFixed(2))]; });
}

mkdirSync(join(OUT, 'frames'), { recursive: true });
copyFileSync(join(ROOT, 'tools/video/director.html'), join(ROOT, 'web/director.html'));
const idx = JSON.parse(readFileSync(join(ROOT, 'web/public/packs/local/index.json'), 'utf8'));
const PACK = 'local/' + idx.packs.find(p => p.team === (process.env.VIDEO_TEAM || 'SwimTrek Blue') && p.map === (process.env.VIDEO_MAP || 'lotus')).file;
const jetbrainsShots = existsSync(join(ROOT, 'submission/jetbrains/screenshots'))
  ? readdirSync(join(ROOT, 'submission/jetbrains/screenshots')).filter(f => f.endsWith('.png')).sort().slice(0, 2) : [];
for (const f of jetbrainsShots) copyFileSync(join(ROOT, 'submission/jetbrains/screenshots', f), join(ROOT, 'web/public', 'jb-' + f));

const server = spawn('npx', ['vite', '--port', '4176', '--strictPort'], { cwd: join(ROOT, 'web'), stdio: 'ignore' });
await sleep(4000);
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:4176/director.html?pack=' + encodeURIComponent(PACK));
const app = page.frameLocator('#app');
await app.locator('#panel-scout').filter({ hasText: 'rounds in view' }).waitFor({ timeout: 30000 });
await sleep(800);

const d = (fn, ...args) => page.evaluate(([fn, args]) => window.director[fn](...args), [fn, args]);
async function point(x, y, click = false) { await d('pointer', x, y, click); }
async function clickAt(x, y, pause = 450) { await point(x, y); await sleep(pause); await page.mouse.click(x, y); await point(x, y, true); await sleep(200); }
async function click(locator, pause = 450) {
  await locator.scrollIntoViewIfNeeded();             // targets inside scrolling lists must be on screen
  const b = await locator.boundingBox(); await clickAt(b.x + b.width / 2, b.y + b.height / 2, pause);
}
async function mapAt(fx, fy) { const b = await app.locator('#map').boundingBox(); return [b.x + b.width * fx, b.y + b.height * fy]; }
async function select(locator, value) { await click(locator, 350); await locator.selectOption(value); }

const frames = [];
const cdp = await page.context().newCDPSession(page);
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const name = String(frames.length).padStart(6, '0') + '.jpg';
  writeFileSync(join(OUT, 'frames', name), Buffer.from(data, 'base64'));
  frames.push({ name, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

const ACTIONS = {
  async hook() {
    await d('cam', 690, 500, 1.25);
    await d('card', `<h1>Cloud9 GC vs<br>SwimTrek Blue</h1><p>Game Changers NA 2026 playoffs. What does their defence actually do on Lotus?</p>`, 'side');
  },
  async intro() {
    await d('card', `<div class="mark"><i></i>DRY<b>RUN</b></div><h2>Scout their defence. Stress-test your plan against it.</h2><p class="note">Real Game Changers 2026 data from GRID, in the judges' mode. The public demo runs on synthetic rounds.</p>`);
    await d('cam', 960, 480, 1);
    await sleep(6500); await d('card', null);
    await sleep(2500); await d('cam', 1660, 250, 1.6);
    await sleep(4500); await d('cam', 960, 480, 1);
  },
  async operator() {
    await d('cam', 1660, 400, 1.55);
    await sleep(7000); await d('cam', 690, 500, 1.3);
    await sleep(6000); await click(app.getByRole('button', { name: '20–40 s' })); await d('hidePointer');
    await sleep(4500); await click(app.getByRole('button', { name: '0–20 s' })); await d('hidePointer'); await d('cam', 960, 480, 1);
  },
  async utility() {
    await click(app.getByRole('button', { name: 'Smokes & walls' })); await d('hidePointer');
    await sleep(1500); await d('cam', 1660, 640, 1.5);
    await sleep(4000); await d('cam', 960, 480, 1);
    await sleep(900); await click(app.locator('#spotList li').first()); await d('hidePointer');
    await sleep(3500); await click(app.getByRole('button', { name: 'Smokes & walls' })); await d('hidePointer');
  },
  async build() {
    await click(app.getByRole('tab', { name: 'Self-scout' }));
    const items = await app.locator('#ownList li').allInnerTexts();
    const t = x => { const m = x.match(/first fight (\d+):(\d\d)/); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
    const ok = items.map((x, i) => ({ i, t: t(x), won: /round won/.test(x) })).filter(x => x.t >= 20);
    const pick = (ok.find(x => x.won) ?? ok[0] ?? { i: 0 }).i;      // a full execute, preferring a won round
    await sleep(2200); await click(app.locator('#ownList li').nth(pick)); await d('hidePointer');
    await sleep(3500); await click(app.locator('#ownList li').nth(pick).locator('.load'));
    await app.locator('#routebar button.player').first().filter({ hasNotText: 'empty' }).waitFor({ timeout: 5000 });   // the plan really loaded
    await sleep(2500); await click(app.getByRole('button', { name: 'Hold +3 s' })); await d('hidePointer');
  },
  async stress() {
    await click(app.locator('#stress'), 600); await d('hidePointer');
    await sleep(2500); await d('cam', 1660, 330, 1.6);
    await sleep(8000); await d('cam', 960, 480, 1);
  },
  async evidence() {
    await click(app.getByRole('tab', { name: /Evidence/ }));
    await sleep(2000); await click(app.locator('#evidence li').first()); await d('hidePointer');
    await sleep(500); await d('cam', 690, 500, 1.35);
    await sleep(6500); await d('cam', 960, 480, 1); await page.keyboard.press('Escape');
  },
  async compare() {
    await click(app.getByRole('button', { name: 'Duplicate' }));
    await sleep(1200); await select(app.locator('#routebar select').first(), String(3.0 * 100)).catch(() => {});
    await d('hidePointer'); await sleep(1500); await d('cam', 1660, 420, 1.5);
    await sleep(6500); await d('cam', 960, 480, 1);
  },
  async results() {
    await d('card', `<h1>Validated, and honest about its limits</h1>
      <div class="grid">
        <div><div class="big">+1.3%</div><p>first-contact log loss vs the opponent's own timing on 409 held-out series in date order (95% CI 1.1–1.5%)</p></div>
        <div><div class="big">13 / 14</div><p>map-folds where the route model beat that baseline</p></div>
        <div><div class="big">1.5 M</div><p>ability casts and every buy-phase inventory read from the official GRID data</p></div>
        <div><div class="big">~50%</div><p>of defender-seconds unobserved in the feed: always shown as unknown, never as safe</p></div>
      </div><p class="note">Licensed GRID data, analysed locally and never committed. Details: docs/VALIDATION_REPORT.md, docs/DATASET_AUDIT.md</p>`);
  },
  async jetbrains() {
    const shots = jetbrainsShots.map(f => `<img src="./jb-${f}" alt="">`).join('');
    await d('card', `<h1>Built with IntelliJ IDEA</h1>${shots ? `<div class="shots">${shots}</div>` : ''}
      <ul><li>15 shared run configurations: dev server, builds, data pipeline, research</li>
      <li>pytest, Vitest and Playwright in the IDE test runners</li>
      <li>Python debugger on the exposure rule and the feed parser</li>
      <li>Inspections and rename refactoring, run by an AI agent through the IDE's MCP server</li></ul>`);
  },
  async close() {
    await d('card', `<div class="mark"><i></i>DRY<b>RUN</b></div><h2>Test tomorrow's strategy against yesterday's opponents.</h2><div class="url">dryrun.hayaix.tech</div><p class="note">github.com/thosuperman/dry-run · Cloud9 × JetBrains hackathon 2026</p>`);
  },
};

await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await sleep(400);
const timeline = [];
for (const s of script.scenes) {
  const speech = duration(join(TTS, s.id + '.aiff'));
  const caps = captions(s.text, speech);
  const start = Date.now() / 1000;
  timeline.push({ id: s.id, start, length: LENGTH[s.id], speech, captions: caps });
  await d('scene', s.title, caps.map(([at, text]) => [at, text]));
  const ends = sleep(LENGTH[s.id] * 1000);
  await ACTIONS[s.id]();
  await ends;
}
await cdp.send('Page.stopScreencast');
await sleep(500);
writeFileSync(join(OUT, 'frames.json'), JSON.stringify(frames));
writeFileSync(join(OUT, 'timeline.json'), JSON.stringify(timeline, null, 1));
console.log(`captured ${frames.length} frames over ${(frames.at(-1).t - frames[0].t).toFixed(1)} s`);
await browser.close();
server.kill();
for (const f of ['web/director.html', ...jetbrainsShots.map(f => 'web/public/jb-' + f)]) { try { (await import('node:fs')).unlinkSync(join(ROOT, f)); } catch {} }
