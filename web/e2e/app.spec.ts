import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DEMO = '/#synthetic%2Fsynthetic_0.json';
async function open(page: Page, url = DEMO) { await page.goto(url); await expect(page.locator('#panel-read')).toContainText('rounds in view'); }
const mapBox = async (page: Page) => (await page.locator('#map').boundingBox())!;
async function clickMap(page: Page, fx: number, fy: number) {
  const b = await mapBox(page); await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
}

// Any uncaught exception in the page fails the test that triggered it.
let pageErrors: string[] = [];
test.beforeEach(({ page }) => { pageErrors = []; page.on('pageerror', error => pageErrors.push(error.message)); });
test.afterEach(() => { expect(pageErrors).toEqual([]); });

test('public demo opens on a prepared plan with real numbers and a synthetic-data label', async ({ page }) => {
  await open(page);
  await expect(page.locator('#mode')).toHaveText('SYNTHETIC DEMO DATA');
  await expect(page.locator('#panel-read')).toContainText('seen by');
  await expect(page.locator('#panel-read')).toContainText('classifiable rounds');
  await expect(page.locator('#notice')).toContainText('contains no GRID data');
});

test('draw a new route, undo and redo', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await expect(page.locator('#panel-read')).toContainText('Draw the execute');
  await clickMap(page, 0.5, 0.85); await clickMap(page, 0.2, 0.78); await clickMap(page, 0.2, 0.35);
  await expect(page.locator('#panel-read')).not.toContainText('Draw the execute');
  await expect(page.locator('#evCount')).not.toHaveText('');
  const before = (await page.locator('.routebar .player.on').textContent())!;
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('.routebar .player.on')).not.toHaveText(before);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(page.locator('.routebar .player.on')).toHaveText(before);
});

test('drag a waypoint, hold, delete', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await clickMap(page, 0.5, 0.85); await clickMap(page, 0.2, 0.78);
  const b = await mapBox(page);
  const end0 = (await page.locator('.routebar .player.on').textContent())!;
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.78); await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.4, { steps: 8 }); await page.mouse.up();
  await expect(page.locator('.routebar .player.on')).not.toHaveText(end0);         // longer route -> later end time
  await page.keyboard.press('h');
  await expect(page.locator('#toast')).toContainText('holds 3 s');
  await page.keyboard.press('Delete');
  await expect(page.locator('#panel-read')).toContainText('Draw the execute');      // one waypoint left
});

test('compare two plans on the same rounds', async ({ page }) => {
  await open(page);
  await page.locator('#cmpSel').selectOption({ label: 'B slow default, late hit' });
  const panel = page.locator('#panel-compare');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('McNemar');
  await expect(panel).toContainText('not a causal effect');
  await expect(panel.locator('table.cmp')).toBeVisible();
});

test('evidence round opens a replay; filters change the round count', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await expect(page.locator('#focus')).toContainText('Replaying one round');
  await expect(page.locator('#roundDetail')).toBeVisible();
  await page.locator('#fRecency').selectOption('30');
  await expect(page.locator('#evSummary')).toContainText('Showing 30 of 48');
  await page.locator('#fRecency').selectOption('15');
  await page.locator('#fOutcome').selectOption('won');
  await page.getByRole('tab', { name: 'Stress test' }).click();
  await expect(page.locator('#panel-read')).toContainText('Not enough history');     // abstains instead of guessing
});

test('patch freshness warning and filter', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Stress test' }).click();
  await expect(page.locator('#panel-read')).toContainText('predate patch S1.1');
  await page.getByText('Use only newer rounds').click();
  await expect(page.locator('#evSummary')).toContainText('Showing 18 of 48');
});

test('help dialog via keyboard', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Shift+?');
  await expect(page.locator('#helpDlg')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#helpDlg')).toBeHidden();
});

test('mobile layout has no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.locator('#panel-read')).toContainText('seen by');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('production build contains only synthetic packs', () => {
  const dist = join(fileURLToPath(new URL('..', import.meta.url)), 'dist', 'packs');
  expect(existsSync(join(dist, 'local'))).toBe(false);
  for (const dir of readdirSync(dist)) for (const f of readdirSync(join(dist, dir)))
    if (f.endsWith('.json') && f !== 'index.json') expect(readFileSync(join(dist, dir, f), 'utf8').slice(0, 300)).toMatch(/"mode":\s*"synthetic"/);
});

test('self-scout replays our past rounds and loads one as an editable plan', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Self-scout' }).click();
  const panel = page.locator('#panel-self');
  await expect(panel).toContainText('would have been flagged');
  await expect(panel).toContainText('other');                                         // own series excluded
  await panel.locator('#ownList li').first().click();
  await expect(panel.locator('#ownList li.on')).toHaveCount(1);
  await panel.locator('#ownList .load').first().click();
  await expect(page.locator('#planSel option:checked')).toContainText('Your team vs');
  await expect(page.locator('.routebar .player')).not.toHaveCount(0);
  await expect(page.locator('#panel-read')).toContainText('classifiable rounds');
});

test('exports a preparation brief with its evidence and data provenance', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Stress test' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download preparation brief' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('dry-run-preparation.txt');
  const brief = readFileSync((await file.path())!, 'utf8');
  expect(brief).toContain('Synthetic demonstration data');
  expect(brief).toContain('classifiable rounds');
  expect(brief).toContain('Filters:');
  expect(brief).toContain('Waypoint schedule');
  expect(brief).toContain('Exposure across all eligible rounds');
  expect(brief).toContain('Exposure seen: vs');
  expect(brief).toContain('Rounds with no exposure in observed moments');
  expect(brief).toContain('Unclear:');
});

test('a pack without calibration still shows exposure and withholds the probability', async ({ page }) => {
  await page.route('**/synthetic_0.json', async route => {
    const response = await route.fetch();
    const pack = await response.json();
    pack.calib.w = null;
    await route.fulfill({ json: pack });
  });
  await open(page);
  await expect(page.locator('#panel-read')).toContainText('First-contact probability unavailable');
  await expect(page.locator('#panel-read')).toContainText('classifiable rounds');
  await expect(page.locator('#curveA')).toHaveCount(0);
});

test('standalone judge build opens from disk with offline networking', async ({ page, context }, testInfo) => {
  const { execFileSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const output = testInfo.outputPath('dry-run.html');
  const { mkdirSync } = await import('node:fs');
  mkdirSync(testInfo.outputDir, { recursive: true });
  execFileSync('python3', ['../tools/portable.py', output]);
  await context.setOffline(true);
  await open(page, pathToFileURL(output).href);
  await expect(page.locator('#mode')).toHaveText('SYNTHETIC DEMO DATA');
  await page.locator('#pack').selectOption({ index: 1 });
  await expect(page.locator('#panel-read')).toContainText('Team Cirrus');
});

test('guided demo runs the model, opens exact evidence and compares the alternate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.getByRole('button', { name: 'Guided demo' }).click();
  const guide = page.locator('#guide');
  await expect(guide).toContainText('48 synthetic defensive rounds');
  await expect(guide.getByRole('button', { name: 'Run stress test' })).toHaveCount(0);
  const next = guide.getByRole('button', { name: /^Next/ });
  await next.click();
  await expect(page.locator('#runStatus')).toHaveText('Stress test complete');
  await expect(page.locator('#clock')).toHaveText('0:10');
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Play');
  await next.click();
  await expect(page.locator('#roundDetail')).toBeVisible();
  await expect(page.locator('#mapContext')).toHaveText('Selected round replay');
  await expect(page.locator('#evidence li.on')).toBeInViewport();
  await next.click();
  await expect(page.locator('#panel-compare table')).toBeVisible();
  await expect(page.locator('#panel-compare')).toContainText('Compared over the same');
  await expect(page.getByRole('tab', { name: 'Compare' })).toHaveAttribute('aria-selected', 'true');
  await next.click();
  await expect(page.locator('#focus')).toContainText('Replaying one round');
  const download = page.waitForEvent('download');
  await guide.getByRole('button', { name: 'Download brief' }).click();
  expect((await download).suggestedFilename()).toBe('dry-run-preparation.txt');
  await expect(guide).toBeHidden();
});

test('map camera zooms, pans without editing, displays density and expands', async ({ page }) => {
  await open(page);
  const route = page.locator('.routebar .player.on');
  const before = await route.textContent();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.locator('#zoomLevel')).toHaveText('125%');
  const b = await mapBox(page);
  await page.keyboard.down('Shift');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 45, b.y + b.height / 2 + 10);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(route).toHaveText(before!);
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await expect(page.locator('#zoomLevel')).toHaveText('100%');
  await page.getByRole('button', { name: 'Density' }).click();
  await expect(page.locator('#mapContext')).toHaveText('Observed defender density');
  await page.getByRole('button', { name: 'Expand', exact: true }).click();
  await expect(page.locator('.stage')).toHaveClass(/expanded/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.stage')).not.toHaveClass(/expanded/);
});

test('keyboard map editor plots and a thin sample withholds the stress-test read', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  const map = page.locator('#map');
  await map.focus();
  for (const key of ['Enter', 'Enter', 'Shift+ArrowLeft', 'Enter']) await map.press(key);
  await expect(page.locator('#stress')).toBeEnabled();
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#fRecency').selectOption('15');
  await page.locator('#fOutcome').selectOption('won');
  await page.locator('#stress').click();
  await expect(page.locator('#runStatus')).toHaveText('Insufficient evidence');
  await expect(page.locator('#panel-read')).toContainText('Not enough history');
});

for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 800 }, { width: 834, height: 1112 }]) {
  test(`workspace fits ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    const chart = await page.locator('#chart').boundingBox();
    if (viewport.width === 1920) expect(chart!.y + chart!.height).toBeLessThan(viewport.height);
  });
}

test('resizing while a pack is still loading does not throw', async ({ page }) => {
  await page.route('**/packs/synthetic/synthetic_0.json', async route => { await new Promise(r => setTimeout(r, 400)); await route.continue(); });
  await page.goto(DEMO);
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(page.locator('#panel-read')).toContainText('rounds in view');
});

test('switching opponent clears a round replay from the previous pack', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await expect(page.locator('#focus')).toContainText('Replaying one round');
  await page.locator('#pack').selectOption('synthetic/synthetic_1.json');
  await expect(page.locator('#panel-read')).toContainText('Team Cirrus');
  await expect(page.locator('#focus')).toHaveText('');
});

test('a distant cluster of off-map positions does not shrink the map', async ({ page }) => {
  await open(page);
  const plain = await page.evaluate(() => (document.getElementById('map') as HTMLCanvasElement).toDataURL());
  await page.route('**/packs/synthetic/synthetic_0.json', async route => {
    const pack = await (await route.fetch()).json();
    const OFFSET = 2048, STRIDE = 4096;
    for (let i = 0; i < 36; i++) pack.map.walk.push((-300 + (i % 6) + OFFSET) * STRIDE + (i / 6 | 0) + OFFSET);
    await route.fulfill({ json: pack });
  });
  await page.reload();
  await expect(page.locator('#panel-read')).toContainText('rounds in view');
  const withStray = await page.evaluate(() => (document.getElementById('map') as HTMLCanvasElement).toDataURL());
  expect(withStray).toBe(plain);
});

test('scout view: Operator profile, utility spots by time window, and the plan checked against them', async ({ page }) => {
  await open(page);
  const scout = page.locator('#panel-scout');
  await expect(page.getByRole('tab', { name: 'Scout', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(scout).toContainText(/Operator\s*\d+ of 48 rounds/);
  await expect(scout.locator('#spotList li').first()).toContainText(/of 48 rounds/);
  await scout.locator('#spotList li').first().click();
  await expect(scout.locator('#spotList li.on')).toHaveCount(1);
  await scout.getByRole('button', { name: '20–40 s' }).click();
  await expect(scout.getByRole('button', { name: '20–40 s' })).toHaveAttribute('aria-pressed', 'true');
  await scout.getByRole('button', { name: 'Smokes & walls' }).click();
  await expect(scout.locator('#spotList li').first()).toContainText('Veil Smoke');
  await page.getByRole('tab', { name: 'Stress test' }).click();
  await expect(page.locator('#panel-read .tendency')).toContainText(/Operator holder.*of \d+ rounds/);
  await expect(page.locator('#panel-read .tendency')).toContainText(/trap or camera.*of 48 rounds/);
});

test('local GRID packs are not requested outside development and the judges area', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', r => { if (r.url().includes('/packs/local/')) asked.push(r.url()); });
  await open(page);
  expect(asked).toEqual([]);
});

test('a round observed for one second is never described as a clear opening, in the UI or the brief', async ({ page }) => {
  // Synthetic regression: five-second route; every historical round is fully observed and unexposed at second 0, then ends.
  const res = await page.request.get('/packs/synthetic/synthetic_0.json');
  const pack = await res.json();
  pack.vis.pairs = [];
  for (const h of pack.history) {
    h.until = 1;
    h.obs = h.obs.map(() => (1 << h.defenders.length) - 1);
    h.x = h.x.map((row: number[]) => row.map(() => 20000)); h.y = h.y.map((row: number[]) => row.map(() => 20000));
  }
  await page.route('**/packs/synthetic/synthetic_0.json', route => route.fulfill({ json: pack }));
  const plan = { id: 'cov', name: 'Five seconds', updated: 1, routes: [{ id: 'r1', name: 'P1', color: '#4aa8ff', start: 0, pace: 540, pts: [{ x: 0, y: 0, hold: 0 }, { x: 2160, y: 0, hold: 0 }] }] };
  await page.addInitScript(p => localStorage.setItem('dryrun.plans.v1.synthetic/synthetic_0.json', JSON.stringify([p])), plan);
  await open(page);
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.getByRole('button', { name: /No exposure seen/ }).click();
  const first = page.locator('#evidence li').first();
  await expect(first).toContainText('No exposure in observed moments');
  await expect(first).toContainText('1 of 5 route seconds');
  await expect(first).toContainText('the other 4 s');
  await expect(page.locator('#evidence')).not.toContainText(/\bclear\b|\bclean\b|stayed/i);
  await expect(page.locator('#evTabNote')).toContainText('not a claim that the whole opening was clear');
  await page.getByRole('tab', { name: 'Stress test' }).click();
  const download = page.waitForEvent('download');
  await page.locator('#brief').click();
  const path = await (await download).path();
  const brief = readFileSync(path!, 'utf8');
  expect(brief).toContain('Rounds with no exposure in observed moments: 48');
  expect(brief).toContain('not a claim about the whole opening');
  expect(brief).not.toMatch(/Clear rounds|Stayed clear|\bclean\b|\bclear\b/i);
});
