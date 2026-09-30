// T055 [US4] Aptitude test flow — quickstart 3.1, 3.2; FR-015, FR-016, FR-018
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

async function answerCurrent(page: Page, value: 1 | 2 | 3 | 4 | 5) {
  await page.getByTestId('question').getByRole('radio', { name: String(value) }).check();
}

async function answerN(page: Page, n: number, value: 1 | 2 | 3 | 4 | 5 = 4) {
  for (let i = 0; i < n; i++) {
    await answerCurrent(page, value);
    await page.getByRole('button', { name: '下一題' }).click();
  }
}

test('reload after question 5 → resume at question 6', async ({ page }) => {
  await page.goto('/aptitude');
  await answerN(page, 5);
  await page.reload();
  await page.getByRole('button', { name: '繼續上次作答' }).click();
  await expect(page.getByTestId('progress')).toContainText('6 / 12');
});

test('finishing shows ≥3 dimension scores, ≥3 jobs and the interpretation CTA to company LINE', async ({
  page,
  lineNav,
  isMobile,
}) => {
  await page.goto('/aptitude');
  await answerN(page, 11);
  await answerCurrent(page, 4);
  await page.getByRole('button', { name: '送出' }).click();

  await expect(page.getByTestId('dimension-score')).toHaveCount(4);
  expect(await page.getByTestId('suggested-job').count()).toBeGreaterThanOrEqual(3);

  const cta = page.getByRole('link', { name: '請顧問進一步解讀' });
  await expect(cta).toHaveAttribute('href', 'https://line.me/R/ti/p/@hunterwebs');
  if (isMobile) {
    await cta.click();
    await expect.poll(() => lineNav).toContain('https://line.me/R/ti/p/@hunterwebs');
  }
});
