// T030 [US1] Consent-gated tracking — quickstart 1.8, 1.9; FR-008, FR-025
import { allEvents, expect, test } from './fixtures';
import { listEvents } from '../support/db';

test.describe('consent = accept', () => {
  test.use({ consent: 'accept' });

  test('booking click is captured and stored with whitelisted props only', async ({ page, capturedEvents, lineNav }) => {
    await page.goto('/consultants/amy-lin');
    await page.getByRole('link', { name: '預約服務' }).first().click();

    await expect
      .poll(() => allEvents(capturedEvents).filter((e) => e.type === 'booking_click'))
      .toEqual([expect.objectContaining({ props: { consultant: 'amy-lin', from: 'profile' } })]);

    await expect
      .poll(async () => (await listEvents()).filter((e) => e.type === 'booking_click').map((e) => e.props))
      .toEqual([{ consultant: 'amy-lin', from: 'profile' }]);
    void lineNav;
  });
});

test.describe('consent = decline', () => {
  test.use({ consent: 'decline' });

  test('nothing is sent or stored, LINE still opens', async ({ page, capturedEvents, lineNav, isMobile }) => {
    await page.goto('/');
    await page.goto('/consultants');
    await page.goto('/consultants/amy-lin');
    await page.getByRole('link', { name: '預約服務' }).first().click();
    if (isMobile) await expect.poll(() => lineNav).toContain('https://line.me/R/ti/p/@amy');
    else await expect(page.getByTestId('line-qr')).toBeVisible();

    await page.waitForTimeout(500); // allow any (erroneous) beacon to fire
    expect(capturedEvents).toEqual([]);
    expect(await listEvents()).toEqual([]);
  });
});

test.describe('consent = unset', () => {
  test.use({ consent: 'unset' });

  test('banner appears; declining keeps the site fully usable', async ({ page, capturedEvents }) => {
    await page.goto('/consultants');
    const banner = page.getByRole('region', { name: '追蹤同意' });
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: '拒絕' }).click();
    await expect(banner).toBeHidden();

    await page.getByRole('group', { name: '服務地區' }).getByRole('checkbox', { name: '高雄市' }).check();
    await expect(page.getByTestId('consultant-card')).toHaveCount(1);
    expect(capturedEvents).toEqual([]);
  });
});
