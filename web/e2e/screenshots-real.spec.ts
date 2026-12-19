// Devpost screenshots of the REAL data flow, captured from the deployed judges' area (GRID licence §4(b):
// outputs may be shown to judges and in the submission). Credentials come from the owner's local file.
// Run on demand:  REAL_SHOTS=1 npx playwright test e2e/screenshots-real.spec.ts
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

const CREDS = `${process.env.HOME}/.config/dryrun/judges-credentials.txt`;
const creds = existsSync(CREDS)
  ? Object.fromEntries(readFileSync(CREDS, 'utf8').trim().split('\n').map(l => l.split('=') as [string, string])) : {};
const OUT = '../../submission-real/screenshots';   // outside the repo: real-data media go to Devpost only
test.skip(!process.env.REAL_SHOTS || !creds.user, 'real-data screenshots only on demand, with judges credentials');
test.use({
  baseURL: 'https://dryrun.hayaix.tech', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1,
  httpCredentials: { username: creds.user ?? '', password: creds.password ?? '' },
});

const longRound = (items: string[]) => {
  // A Cloud9 GC round whose first fight came at 0:20 or later (a full execute), preferring a won round.
  const t = (s: string) => { const m = s.match(/first fight (\d+):(\d\d)/); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
  const ok = items.map((s, i) => ({ i, t: t(s), won: /round won/.test(s) })).filter(x => x.t >= 20);
  return (ok.find(x => x.won) ?? ok[0] ?? { i: 0 }).i;
};
const shot = async (page: Page, name: string) => {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(1, 1079);
  await expect(page.locator('#toast')).toBeHidden({ timeout: 4000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};

test('real-data screenshots: Cloud9 GC vs SwimTrek Blue on Lotus', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/judges/');
  await expect(page.locator('#mode')).toHaveText('GRID DATA · JUDGES ONLY');
  const value = await page.locator('#pack option').evaluateAll(o =>
    (o as HTMLOptionElement[]).find(x => x.textContent!.includes('SwimTrek Blue') && x.textContent!.includes('lotus'))!.value);
  await page.locator('#pack').selectOption(value);
  const scout = page.locator('#panel-scout');
  await expect(scout).toContainText('SwimTrek Blue defending lotus');

  await shot(page, 'real-01-scout-operator');
  await scout.getByRole('button', { name: 'Smokes & walls' }).click();
  await scout.locator('#spotList li').first().click();
  await shot(page, 'real-02-scout-utility');
  await scout.getByRole('button', { name: 'Smokes & walls' }).click();

  await page.getByRole('tab', { name: 'Self-scout' }).click();
  const pick = longRound(await page.locator('#ownList li').allInnerTexts());
  await page.locator('#ownList li').nth(pick).click();
  await shot(page, 'real-03-self-scout');
  await page.locator('#ownList li').nth(pick).locator('.load').click();
  await page.locator('#stress').click();
  await expect(page.locator('#runStatus')).toHaveText(/Stress test complete|Insufficient evidence/);
  await shot(page, 'real-04-stress-test-vs-tendencies');

  await page.getByRole('tab', { name: /Evidence/ }).click();
  await page.locator('#evidence li').first().click();
  await shot(page, 'real-05-evidence-replay');
});
