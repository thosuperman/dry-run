// RECORD_DEMO=1 npx playwright test e2e/record.spec.ts
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test.skip(!process.env.RECORD_DEMO, 'submission recording only');
test('capture the synthetic coaching workflow', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 },
    recordVideo: { dir: 'test-results/recording', size: { width: 1440, height: 900 } } });
  const page = await context.newPage();
  await page.goto('/#synthetic%2Fsynthetic_0.json');
  await expect(page.locator('#mode')).toHaveText('SYNTHETIC DEMO DATA');
  const hold = (ms: number) => page.waitForTimeout(ms);
  await hold(4300);
  await page.getByRole('button', { name: 'Guided demo' }).click();
  await hold(3000);
  await page.locator('#guideNext').click();
  await expect(page.locator('#runStatus')).toHaveText('Stress test complete');
  await hold(1000);
  await page.locator('#guideClose').click();
  await page.locator('#scrub').fill('10');
  await page.locator('#scrub').dispatchEvent('input');
  await hold(8500);
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await hold(9000);
  await page.keyboard.press('Escape');
  await page.locator('#cmpSel').selectOption({ label: 'B slow default, late hit' });
  await expect(page.locator('table.cmp')).toBeVisible();
  await hold(10000);
  await page.getByRole('tab', { name: 'Self-scout' }).click();
  await page.locator('#ownList li').first().click();
  await hold(7000);
  await page.locator('#ownList .load').first().click();
  await hold(7000);
  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#fRecency').selectOption('15');
  await page.locator('#fOutcome').selectOption('won');
  await page.getByRole('tab', { name: 'Read' }).click();
  await expect(page.locator('#panel-read')).toContainText('Not enough history');
  await hold(9000);
  // Closing editorial cards cite aggregate research. Game footage above is the running application.
  for (const [title, description, source] of [
    ['A Cloud9 GC review question', 'GC won 39% of flagged attack rounds and 64% of unflagged ones. Only 75 GC rounds qualified. Review the opening duels before changing an execute.', 'Retrospective, exploratory · docs/INSIGHT_C9.md'],
    ['435 held-out professional series', 'The route model improved first-contact log loss by 1.3% over opponent timing alone. The series-bootstrap interval was 1.2% to 1.5%.', 'Chronological evaluation · docs/VALIDATION_REPORT.md'],
    ['Built with IntelliJ IDEA', 'The IDE debugger verified that a missing defender cannot establish a clear lane. IDEA test runners and inspections also caught a test-discovery error.', 'Workflow evidence · docs/JETBRAINS.md']
  ]) {
    await page.setContent(`<main style="background:#101923;color:#edf5ff;height:100vh;box-sizing:border-box;padding:16vh 10vw;font:36px/1.45 system-ui"><small style="color:#75c2ff">DRY RUN / RESEARCH NOTES</small><h1 style="font-size:58px">${title}</h1><p>${description}</p><small style="color:#a5b7cb">${source}</small></main><style>body{margin:0}</style>`);
    await hold(10500);
  }
  await context.close();
  await page.video()!.saveAs(resolve('test-results/dry-run.webm'));
});
