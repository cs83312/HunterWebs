// T066 [US6] Dashboard numbers and campaign attribution — quickstart 3.6, 3.8; US6-1, US6-2
import { expect, test } from './fixtures';
import { loginAs } from './admin-helpers';
import { SEED, serviceClient } from '../support/db';
import { simulateTraffic } from '../support/simulate-traffic';

// Imported lazily so a missing implementation fails only this spec, not e2e collection.
const aggregateDay = async (...args: Parameters<typeof import('../../../../jobs/nightly/src/aggregate').aggregateDay>) =>
  (await import('../../../../jobs/nightly/src/aggregate')).aggregateDay(...args);

const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );

test('dashboard shows exactly the simulated traffic for 最近 30 天', async ({ page }) => {
  await simulateTraffic({ visits: 100, assessmentStarts: 20, assessmentCompletes: 10, bookings: 5, day: today() });
  await aggregateDay(serviceClient(), today());

  await loginAs(page, SEED.users.admin);
  await page.getByRole('link', { name: '儀表板' }).click();
  await page.getByRole('combobox', { name: '期間' }).selectOption({ label: '最近 30 天' });

  await expect(page.getByTestId('metric-visits')).toContainText('100');
  await expect(page.getByTestId('metric-assessment-start-rate')).toContainText('20%');
  await expect(page.getByTestId('metric-assessment-complete-rate')).toContainText('50%');
  await expect(page.getByTestId('metric-bookings')).toContainText('5');
});

test.describe('campaign attribution', () => {
  test.use({ consent: 'accept' });

  test('visit via utm_campaign=semi-q4 then book → 1 booking for semi-q4', async ({ page, browser, lineNav }) => {
    await page.goto('/?utm_source=fb&utm_medium=cpc&utm_campaign=semi-q4');
    await page.getByRole('link', { name: '顧問團隊' }).first().click();
    await page.locator('[data-testid="consultant-card"][data-slug="amy-lin"]').getByRole('link').first().click();
    await page.getByRole('link', { name: '預約服務' }).first().click();
    void lineNav;

    await expect
      .poll(async () => {
        const { count } = await serviceClient()
          .schema('analytics')
          .from('events')
          .select('*', { count: 'exact', head: true })
          .eq('type', 'booking_click')
          .eq('utm_campaign', 'semi-q4');
        return count;
      })
      .toBe(1);
    await aggregateDay(serviceClient(), today());

    const admin = await browser.newPage();
    await loginAs(admin, SEED.users.admin);
    await admin.getByRole('link', { name: '儀表板' }).click();
    await expect(admin.locator('[data-testid="campaign-row"][data-campaign="semi-q4"]')).toContainText('1');
    await admin.close();
  });
});
