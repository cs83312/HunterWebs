// T029 [US1] Booking via LINE — quickstart 1.1, 1.4, 1.5; SC-001, FR-004..006
import { expect, expectAtMostClicks, test } from './fixtures';

test.describe('LINE 預約', () => {
  test('mobile: home → amy LINE in ≤ 3 clicks', async ({ page, lineNav, isMobile }) => {
    test.skip(!isMobile, 'mobile opens LINE directly');
    await page.goto('/');
    const clicks = expectAtMostClicks(page, 3);
    await clicks.click(page.getByRole('link', { name: '顧問團隊' }).first());
    await clicks.click(page.locator('[data-testid="consultant-card"][data-slug="amy-lin"]').getByRole('link').first());
    await clicks.click(page.getByRole('link', { name: '預約服務' }).first());
    await expect.poll(() => lineNav).toContain('https://line.me/R/ti/p/@amy');
    clicks.assert();
  });

  test('desktop: booking shows QR code svg and LINE ID', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop shows QR instead of opening LINE');
    await page.goto('/consultants/amy-lin');
    await page.getByRole('link', { name: '預約服務' }).first().click();
    const panel = page.getByTestId('line-qr');
    await expect(panel).toBeVisible();
    await expect(panel.locator('svg')).toHaveCount(1);
    await expect(panel).toContainText('@amy');
  });

  test('consultant without LINE (david-huang) books the company LINE', async ({ page }) => {
    await page.goto('/consultants/david-huang');
    await expect(page.getByRole('link', { name: '預約服務' }).first()).toHaveAttribute(
      'href',
      'https://line.me/R/ti/p/@hunterwebs',
    );
  });

  test('each consultant has a shareable profile URL (FR-004)', async ({ page }) => {
    const res = await page.goto('/consultants/cathy-wu');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('吳佳穎');
    await expect(page.getByText('週一至週六 10:00–20:00')).toBeVisible();
    await expect(page.getByRole('link', { name: '預約服務' }).first()).toHaveAttribute('href', 'https://lin.ee/cathy01');
  });
});
