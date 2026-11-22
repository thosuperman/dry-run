// Verifies the public deployment end to end: the coach journey on https://dryrun.hayaix.tech.
// Run on demand:  LIVE=1 npx playwright test e2e/live.spec.ts
// LIVE_IP=<address> pins the host to an IP (useful right after a DNS change); TLS is still fully verified.
import { expect, test } from '@playwright/test';

test.skip(!process.env.LIVE, 'live deployment check only on demand');
test.use({
  baseURL: 'https://dryrun.hayaix.tech',
  launchOptions: process.env.LIVE_IP ? { args: [`--host-resolver-rules=MAP dryrun.hayaix.tech ${process.env.LIVE_IP}`] } : {},
});

test('live demo: choose opponent, draw, stress-test, inspect evidence, revise and compare', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
  page.on('pageerror', e => problems.push(e.message));
  page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });

  await page.goto('/');
  await expect(page.locator('#mode')).toHaveText('SYNTHETIC DEMO DATA');
  await expect(page.locator('#panel-read')).toContainText('rounds in view');

  await page.locator('#pack').selectOption('synthetic/synthetic_1.json');
  await expect(page.locator('#panel-read')).toContainText('Team Cirrus');
  await page.locator('#pack').selectOption('synthetic/synthetic_0.json');
  await expect(page.locator('#panel-read')).toContainText('Team Nimbus');

  await page.getByRole('button', { name: 'New', exact: true }).click();
  const b = (await page.locator('#map').boundingBox())!;
  for (const [x, y] of [[0.52, 0.86], [0.5, 0.6], [0.45, 0.4], [0.4, 0.3]]) await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
  await page.locator('#stress').click();
  await expect(page.locator('#runStatus')).toHaveText(/Stress test complete|Insufficient evidence/);

  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await expect(page.locator('#focus')).toContainText('Replaying one round');
  await page.keyboard.press('Escape');

  await page.locator('#planSel').selectOption({ index: 0 });
  await page.locator('#cmpSel').selectOption({ label: 'B slow default, late hit' });
  await expect(page.locator('#panel-compare table.cmp')).toBeVisible();

  const security = await page.request.get('/');
  expect(security.headers()['strict-transport-security']).toContain('max-age=');
  expect(security.headers()['content-security-policy']).toContain("script-src 'self'");
  expect((await page.request.get('/packs/local/index.json')).status()).toBe(404);
  expect(problems).toEqual([]);
});

test('judges-only real-data area refuses requests without credentials and stays out of search', async ({ request }) => {
  for (const path of ['/judges/', '/judges/packs/local/index.json']) {
    const r = await request.get(path);
    expect(r.status()).toBe(401);
    expect(r.headers()['x-robots-tag']).toContain('noindex');
  }
  expect((await request.get('/packs/local/index.json')).status()).toBe(404);
});
