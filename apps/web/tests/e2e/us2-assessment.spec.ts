// T043 [US2] Assessment → report → recommendation — quickstart 2.1, 2.2, 2.3, 2.5, 2.7
import { expect, test } from './fixtures';
import { financeKaohsiung, fillAssessment, semiHsinchu, submit } from './assessment-helpers';

test.describe('適性評估', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/assessment');
  });

  test('shows progress / total questions', async ({ page }) => {
    await expect(page.getByTestId('progress')).toContainText('4');
  });

  test('半導體 / 10 年 / 新竹 recommends amy with reasons', async ({ page }) => {
    await fillAssessment(page, semiHsinchu);
    await submit(page);
    const report = page.getByTestId('report');
    await expect(report).toBeVisible();
    const amy = report.locator('[data-testid="recommendation"][data-slug="amy-lin"]');
    await expect(amy).toBeVisible();
    await expect(amy.getByTestId('reasons')).toContainText('專精半導體・先進製程');
    await expect(amy.getByTestId('reasons')).toContainText('服務新竹');
  });

  test('same answers twice → same recommendations (FR-012)', async ({ page }) => {
    const run = async () => {
      await page.goto('/assessment');
      await page.getByRole('button', { name: '重新開始' }).click({ timeout: 1000 }).catch(() => {});
      await fillAssessment(page, semiHsinchu);
      await submit(page);
      return page.getByTestId('recommendation').evaluateAll((els) => els.map((e) => e.getAttribute('data-slug')));
    };
    expect(await run()).toEqual(await run());
  });

  test('missing required answer is marked and other answers are kept', async ({ page }) => {
    await fillAssessment(page, { ...semiHsinchu, region: undefined });
    await submit(page);
    await expect(page.getByTestId('question').nth(2)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('question').nth(0).getByRole('checkbox', { name: '先進製程' })).toBeChecked();
    await expect(page.getByTestId('question').nth(1).getByRole('spinbutton')).toHaveValue('10');
    await expect(page.getByTestId('report')).toHaveCount(0);
  });

  test('no match → company LINE fallback with a reason', async ({ page }) => {
    await fillAssessment(page, financeKaohsiung);
    await submit(page);
    const fallback = page.getByTestId('fallback');
    await expect(fallback).toBeVisible();
    await expect(fallback).toContainText(/[一-鿿]{6,}/);
    await expect(fallback.getByRole('link', { name: /預約服務|聯繫公司官方 LINE/ })).toHaveAttribute(
      'href',
      'https://line.me/R/ti/p/@hunterwebs',
    );
  });

  test('booking from the report opens amy LINE', async ({ page, lineNav, isMobile }) => {
    await fillAssessment(page, semiHsinchu);
    await submit(page);
    await page
      .locator('[data-testid="recommendation"][data-slug="amy-lin"]')
      .getByRole('link', { name: '預約服務' })
      .click();
    if (isMobile) await expect.poll(() => lineNav).toContain('https://line.me/R/ti/p/@amy');
    else await expect(page.getByTestId('line-qr')).toContainText('@amy');
  });
});
