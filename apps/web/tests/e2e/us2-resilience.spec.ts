// T045 [US2] Draft resume and store outage — edge cases "中途離開", "雲端資料暫時無法存取"; constitution IV
import { expect, test } from './fixtures';
import { fillAssessment, semiHsinchu, submit } from './assessment-helpers';

test('reload mid-way → offer to continue; continuing restores answers', async ({ page }) => {
  await page.goto('/assessment');
  await fillAssessment(page, { specialty: '先進製程', years: 10 });
  await page.reload();

  await expect(page.getByRole('button', { name: '繼續上次作答' })).toBeVisible();
  await expect(page.getByRole('button', { name: '重新開始' })).toBeVisible();
  await page.getByRole('button', { name: '繼續上次作答' }).click();

  await expect(page.getByTestId('question').nth(0).getByRole('checkbox', { name: '先進製程' })).toBeChecked();
  await expect(page.getByTestId('question').nth(1).getByRole('spinbutton')).toHaveValue('10');
});

test('API 503 → retry message and all answers kept', async ({ page }) => {
  await page.route('**/api/assessments', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'store_unavailable', message: '系統暫時無法儲存，請稍後再試' } }),
    }),
  );
  await page.goto('/assessment');
  await fillAssessment(page, semiHsinchu);
  await submit(page);

  await expect(page.getByRole('alert')).toContainText('稍後再試');
  await expect(page.getByTestId('question').nth(0).getByRole('checkbox', { name: '先進製程' })).toBeChecked();
  await expect(page.getByTestId('question').nth(1).getByRole('spinbutton')).toHaveValue('10');
  await expect(page.getByTestId('question').nth(2).getByRole('radio', { name: '新竹' })).toBeChecked();
  await expect(page.getByTestId('question').nth(3).getByRole('radio', { name: '技術深耕' })).toBeChecked();
});
