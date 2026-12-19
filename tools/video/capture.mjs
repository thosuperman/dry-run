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
const script = JSON.parse(readFileSync(join(ROOT, 'tools/video/script.json'), 'utf8'));
const AUDIO_DELAY = 0.5;                                     // narration starts this long after each scene cut
const LENGTH = { hook: 9, intro: 19, build: 21, stress: 22, evidence: 19, compare: 18.5, results: 25, jetbrains: 14.5, close: 9 };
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
copyFileSync(join(ROOT, 'tools/video/director.html'), join(ROOT, 'web/dist/director.html'));
const jetbrainsShots = existsSync(join(ROOT, 'submission/jetbrains/screenshots'))
  ? readdirSync(join(ROOT, 'submission/jetbrains/screenshots')).filter(f => f.endsWith('.png')).sort().slice(0, 2) : [];
for (const f of jetbrainsShots) copyFileSync(join(ROOT, 'submission/jetbrains/screenshots', f), join(ROOT, 'web/dist', 'jb-' + f));

const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { cwd: join(ROOT, 'web'), stdio: 'ignore' });
await sleep(2500);
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:4176/director.html');
const app = page.frameLocator('#app');
await app.locator('#panel-scout').filter({ hasText: 'rounds in view' }).waitFor({ timeout: 30000 });   // packs with scouting open on Scout
await app.locator('#tab-read').click();                    // this cut tells the stress-test story
await app.locator('#panel-read').filter({ hasText: 'rounds in view' }).waitFor();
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
    await d('cam', 730, 560, 1.3);
    await click(app.locator('#density'), 50);
    await d('hidePointer');
    await d('card', `<h1>Your opponent has patterns.<br>Your strategy has assumptions.</h1><p>What if you could test them before match day?</p>`, 'side');
    await click(app.locator('#play'), 50); await d('hidePointer');
  },
  async intro() {
    await d('card', `<div class="mark"><i></i>DRY<b>RUN</b></div><h2>Rehearse the execute against the opponent's real defensive rounds.</h2><p class="note">Public demo: synthetic rounds. Research: licensed GRID match data, analysed locally.</p>`);
    await click(app.locator('#play'), 50); await d('hidePointer');
    await click(app.locator('#density'), 50); await d('hidePointer');
    await d('cam', 960, 480, 1);
    await sleep(5200); await d('card', null);
    await sleep(4300); await d('cam', 1720, 30, 2.2);              // the synthetic-data label
    await sleep(3200); await d('cam', 960, 480, 1);
  },
  async build() {
    await select(app.locator('#pack'), 'synthetic/synthetic_1.json');
    await sleep(1400);
    await select(app.locator('#pack'), 'synthetic/synthetic_0.json');
    await sleep(600);
    await click(app.getByRole('tab', { name: 'Stress test' }), 250);   // a pack load reopens Scout
    await click(app.getByRole('button', { name: 'New', exact: true }));
    for (const [fx, fy] of [[0.53, 0.84], [0.62, 0.8], [0.7, 0.62], [0.72, 0.42], [0.69, 0.3]]) { await clickAt(...await mapAt(fx, fy), 380); }
    await click(app.getByRole('button', { name: '+ Player' }));
    for (const [fx, fy] of [[0.5, 0.84], [0.5, 0.62], [0.5, 0.44], [0.57, 0.33]]) { await clickAt(...await mapAt(fx, fy), 380); }
    const [ax, ay] = await mapAt(0.5, 0.62), [bx, by] = await mapAt(0.43, 0.6);
    await point(ax, ay); await sleep(450); await page.mouse.move(ax, ay); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { const x = ax + (bx - ax) * i / 12, y = ay + (by - ay) * i / 12; await page.mouse.move(x, y); await point(x, y); await sleep(45); }
    await page.mouse.up(); await sleep(500);
    await click(app.getByRole('button', { name: 'Hold +3 s' }));
    await d('hidePointer');
  },
  async stress() {
    await select(app.locator('#planSel'), { index: 0 });
    await sleep(900);
    await click(app.locator('#stress'), 600); await d('hidePointer');
    await sleep(3800); await d('cam', 1660, 330, 1.55);           // headline, interval and missing-position range
    await sleep(6500); await d('cam', 700, 860, 1.5);             // timeline: shaded unresolved rounds
    await sleep(4200); await d('cam', 960, 480, 1);
  },
  async evidence() {
    await click(app.getByRole('tab', { name: /Evidence/ }));
    await sleep(2600);
    await click(app.locator('#evidence li').first()); await d('hidePointer');
    await sleep(500); await d('cam', 760, 520, 1.45);             // the replayed round on the map
    await sleep(5200); await d('cam', 960, 480, 1);
    await sleep(1200); await click(app.locator('[data-ev="unclear"]')); await d('hidePointer');
    await sleep(3500); await page.keyboard.press('Escape');
  },
  async compare() {
    await select(app.locator('#cmpSel'), { label: 'B slow default, late hit' }); await d('hidePointer');
    await sleep(1500); await d('cam', 1660, 480, 1.5);            // verdict and paired table
    await sleep(6500); await d('cam', 960, 480, 1);
    await sleep(1400); await click(app.locator('#discList li').first()); await d('hidePointer');
  },
  async results() {
    await page.keyboard.press('Escape');
    await d('card', `<h1>Validated on real professional data</h1>
      <div class="grid">
        <div><div class="big">+1.3%</div><p>first-contact log loss vs the opponent's own timing, 409 held-out series in date order (95% CI 1.1–1.5%)</p></div>
        <div><div class="big">13 / 14</div><p>map-folds where the route model beat that baseline</p></div>
        <div><div class="big">39% vs 64%</div><p>Cloud9 GC rounds won when the route crossed watched ground vs not (75 rounds, p = 0.038). One of about 20 looks; none survives correction</p></div>
        <div><div class="big">0 / 10</div><p>GC rounds won when the first fight came exactly where the history expected a defender (also exploratory)</p></div>
      </div><p class="note">Licensed GRID data, analysed locally and never redistributed. Method and caveats: docs/VALIDATION_REPORT.md and docs/INSIGHT_C9.md</p>`);
  },
  async jetbrains() {
    const shots = jetbrainsShots.map(f => `<img src="./jb-${f}" alt="">`).join('');
    await d('card', `<h1>Built with IntelliJ IDEA</h1>${shots ? `<div class="shots">${shots}</div>` : ''}
      <ul><li>15 shared run configurations: dev server, builds, pipeline, research</li>
      <li>pytest, Vitest and Playwright in the IDE test runners</li>
      <li>Python debugger on the exposure rule and the feed parser</li>
      <li>Inspections and rename refactoring; the IDE run exposed a test-discovery bug</li></ul>`);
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
