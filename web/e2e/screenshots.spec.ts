// Captures the README / Devpost screenshots from real application states (synthetic demo data only).
// Run with:  SHOTS=1 npx playwright test e2e/screenshots.spec.ts
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
const OUT = '../docs/screenshots';
test.skip(!process.env.SHOTS, 'screenshots only on demand');
test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });

async function open(page: Page) {
  await page.goto('/#synthetic%2Fsynthetic_0.json');
  await expect(page.locator('#panel-read')).toContainText('rounds in view');
}
const scrub = async (page: Page, s: number) => { await page.locator('#scrub').fill(String(s)); await page.locator('#scrub').dispatchEvent('input'); };

test('screenshots', async ({ page }) => {
  await open(page);
  await page.screenshot({ path: `${OUT}/01-first-screen.png` });
  await scrub(page, 10);
  await page.screenshot({ path: `${OUT}/02-risk-ribbon-and-timeline.png`, fullPage: true });
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await page.screenshot({ path: `${OUT}/03-evidence-replay.png`, fullPage: true });
  await page.keyboard.press('Escape');
  await page.locator('#cmpSel').selectOption({ label: 'B slow default, late hit' });
  await scrub(page, 16);
  await page.screenshot({ path: `${OUT}/04-plan-comparison.png`, fullPage: true });
  await page.locator('#cmpSel').selectOption('');
  await page.getByRole('tab', { name: 'Read' }).click();
  await page.locator('.notes').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/05-patch-and-missing-data-warnings.png`, fullPage: true });
  await page.getByRole('button', { name: 'New', exact: true }).click();
  const b = (await page.locator('#map').boundingBox())!;
  for (const [fx, fy] of [[0.52, 0.86], [0.8, 0.8], [0.84, 0.5], [0.84, 0.33]]) await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  await page.getByRole('button', { name: '+ Player' }).click();
  for (const [fx, fy] of [[0.5, 0.86], [0.5, 0.5], [0.5, 0.36], [0.62, 0.3]]) await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  await scrub(page, 14);
  await page.screenshot({ path: `${OUT}/06-drawing-a-two-player-plan.png`, fullPage: true });
});

test('guided stress test and mobile workspace', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.getByRole('button', { name: 'Guided demo' }).click();
  await page.locator('#guideNext').click();
  await expect(page.locator('#runStatus')).toHaveText('Stress test complete');
  await page.locator('#density').click();
  await page.screenshot({ path: `${OUT}/07-guided-stress-test.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${OUT}/08-mobile-workspace.png`, fullPage: true });
});
