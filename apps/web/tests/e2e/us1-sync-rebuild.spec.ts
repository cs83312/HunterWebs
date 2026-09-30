// T031 [US1] @slow Sheet sync → rebuild → public pages — quickstart 1.6, 1.7; FR-034, FR-037
// Rebuilds the static site, so it only runs when RUN_SLOW=1 (CI nightly).
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures';
import { serviceClient } from '../support/db';
import type { Row } from '../../../../jobs/sheet-sync/src/sync';
import { readFixtureCsv } from '../../../../jobs/fixtures/read-csv';

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, '../..');

const readCsv = (name: string): Row[] => readFixtureCsv(name);

async function syncAndRebuild(fixture: string) {
  // Imported lazily so a missing implementation fails only this spec, not e2e collection.
  const { runSheetSync } = await import('../../../../jobs/sheet-sync/src/sync');
  await runSheetSync({
    readSheet: async () => readCsv(fixture),
    db: serviceClient(),
    writeStatus: async () => {},
    fetchPhoto: async () => null,
    triggerBuild: async () => {},
    now: () => new Date(),
  });
  execSync('npm run build', { cwd: webRoot, stdio: 'inherit' });
}

test.describe.configure({ mode: 'serial' });

test.describe('@slow sheet sync rebuild', () => {
  test.afterAll(async () => {
    await syncAndRebuild('consultants.sample.csv');
  });

  test('paused ben disappears from directory; his page shows notice + company LINE', async ({ page }) => {
    await syncAndRebuild('consultants.paused.csv');

    await page.goto('/consultants');
    await expect(page.locator('[data-testid="consultant-card"][data-slug="ben-chen"]')).toHaveCount(0);

    await page.goto('/consultants/ben-chen');
    await expect(page.getByText('此顧問目前暫停服務')).toBeVisible();
    await expect(page.getByRole('link', { name: /預約服務|聯繫公司官方 LINE/ }).first()).toHaveAttribute(
      'href',
      'https://line.me/R/ti/p/@hunterwebs',
    );
  });

  test('invalid region row keeps amy page unchanged', async ({ page }) => {
    await syncAndRebuild('consultants.sample.csv');
    await page.goto('/consultants/amy-lin');
    const before = await page.locator('main').innerText();

    await syncAndRebuild('consultants.invalid-region.csv');
    await page.goto('/consultants/amy-lin');
    expect(await page.locator('main').innerText()).toBe(before);
  });
});
