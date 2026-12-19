// Captures the README / Devpost screenshots from real application states (synthetic demo data only).
// Run with:  SHOTS=1 npx playwright test e2e/screenshots.spec.ts
// Output: ../submission/screenshots/*.png at exactly 1920×1080 (plus one 390 px mobile capture).
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const OUT = '../submission/screenshots';
test.skip(!process.env.SHOTS, 'screenshots only on demand');
test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#synthetic%2Fsynthetic_0.json');
  await expect(page.locator('#panel-read')).toContainText('rounds in view');
}
const scrub = async (page: Page, s: number) => { await page.locator('#scrub').fill(String(s)); await page.locator('#scrub').dispatchEvent('input'); };
const settle = (page: Page) => page.waitForTimeout(250);
// No focus rings or transient toasts in published captures: blur focus and let any toast time out on its own.
const shot = async (page: Page, name: string) => {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(1, 1079);
  await expect(page.locator('#toast')).toBeHidden({ timeout: 4000 });
  await settle(page);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};

test('devpost screenshots', async ({ page }) => {
  await open(page);

  // 1. Main tactical workspace as a coach first sees it: prepared execute, guided demo offered.
  await page.getByRole('button', { name: 'Guided demo' }).click();
  await shot(page, '01-tactical-workspace');
  await page.locator('#guideClose').click();

  // 2. Route planning: a new plan drawn waypoint by waypoint for two players, with a hold.
  await page.getByRole('button', { name: 'New', exact: true }).click();
  const b = (await page.locator('#map').boundingBox())!;
  const at = (fx: number, fy: number) => page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  for (const [fx, fy] of [[0.53, 0.84], [0.62, 0.8], [0.7, 0.62], [0.72, 0.42], [0.69, 0.3]]) await at(fx, fy);
  await page.keyboard.press('h');
  await page.getByRole('button', { name: '+ Player' }).click();
  for (const [fx, fy] of [[0.5, 0.84], [0.5, 0.6], [0.5, 0.42], [0.58, 0.32]]) await at(fx, fy);
  await scrub(page, 12);
  await shot(page, '02-route-planning');

  // 3. Stress-test result on the prepared plan: headline, interval, missing-position range, first-contact curve.
  await page.locator('#planSel').selectOption({ index: 0 });
  await page.locator('#stress').click();
  await expect(page.locator('#runStatus')).toHaveText('Stress test complete');
  await shot(page, '03-stress-test-result');

  // 4. Encounter-risk visualization: density of observed defenders at the warning second, risk ribbon, timeline.
  await page.locator('#density').click();
  await shot(page, '04-encounter-risk');
  await page.locator('#density').click();

  // 5. Evidence explorer: one supporting round replayed with its encounter link and round timeline.
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await shot(page, '05-evidence-explorer');
  await page.keyboard.press('Escape');

  // 6. Plan A/B comparison on the same rounds and moments.
  await page.locator('#cmpSel').selectOption({ label: 'B slow default, late hit' });
  await scrub(page, 16);
  await shot(page, '06-plan-comparison');
  await page.locator('#cmpSel').selectOption('');

  // 7. Patch awareness and uncertainty: evidence narrowed to rounds after the recorded patch,
  //    so the interval widens and the read reports what it withholds.
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#fFresh').check();
  await page.getByRole('tab', { name: 'Stress test' }).click();
  await scrub(page, 10);
  await shot(page, '07-patch-and-uncertainty');
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#fFresh').uncheck();

  // 8. Self-scout: our own recorded rounds replayed against their history.
  await page.getByRole('tab', { name: 'Self-scout' }).click();
  await page.locator('#ownList li').first().click();
  await shot(page, '08-self-scout');

  // 9. Mobile layout.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('tab', { name: 'Stress test' }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, '09-mobile');
});

// Cover and YouTube thumbnail: a real capture of the app (screenshot 03) framed with the project title.
test('cover and video thumbnail', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const { existsSync } = await import('node:fs');
  const source = existsSync(`${OUT}/real-01-scout-operator.png`) ? 'real-01-scout-operator' : '03-stress-test-result';   // prefer the real-data view
  const shot = 'data:image/png;base64,' + readFileSync(`${OUT}/${source}.png`).toString('base64');
  for (const [name, w, h] of [['../cover', 1920, 1080], ['../video-thumbnail', 1280, 720]] as const) {
    await page.setViewportSize({ width: w, height: h });
    const s = w / 1920;
    await page.setContent(`<style>
      body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:radial-gradient(circle at 78% 40%,#123552 0,#07111b 62%);font-family:-apple-system,"Segoe UI",system-ui,sans-serif;color:#eaf4ff}
      .shot{position:absolute;left:${720 * s}px;top:${150 * s}px;width:${1320 * s}px;border-radius:${18 * s}px;border:${2 * s}px solid #2c5c80;box-shadow:0 0 ${80 * s}px rgba(74,168,255,.35);transform:perspective(${2400 * s}px) rotateY(-9deg)}
      .copy{position:absolute;left:${96 * s}px;top:${250 * s}px;width:${600 * s}px}
      .mark{display:flex;align-items:center;gap:${22 * s}px;font-weight:800;font-size:${112 * s}px;letter-spacing:${6 * s}px}
      .mark i{width:${70 * s}px;height:${70 * s}px;border:${7 * s}px solid #5fc4ff;transform:rotate(45deg);border-radius:${8 * s}px;flex:none}
      .mark b{color:#5fc4ff}
      h2{font-size:${50 * s}px;line-height:1.15;margin:${36 * s}px 0 ${30 * s}px;font-weight:700}
      p{font-size:${27 * s}px;color:#a9c3dc;margin:0 0 ${10 * s}px}
      .tag{position:absolute;left:${96 * s}px;bottom:${70 * s}px;font-size:${22 * s}px;color:#7fa3c2}
    </style>
    <img class="shot" src="${shot}">
    <div class="copy"><div class="mark"><i></i>DRY<b>RUN</b></div>
      <h2>Test tomorrow's strategy against yesterday's opponents</h2>
      <p>Draw the execute. Replay it against their real defensive rounds.</p>
      <p>See where it gets seen, and the rounds behind every number.</p></div>
    <div class="tag">Cloud9 × JetBrains hackathon 2026 · built with IntelliJ IDEA · ${source.startsWith('real') ? 'real GRID data, judges’ mode' : 'synthetic demo data shown'}</div>`);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/${name}.png` });
  }
});
