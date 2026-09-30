// T072 [US7] Competency DB in admin — quickstart 3.9, 3.10; US7 Independent Test
import { expect, test } from './fixtures';
import { loginAs } from './admin-helpers';
import { SEED } from '../support/db';

test.use({ consent: 'decline' });

test('admin finds 半導體製程整合工程師 with TW code, O*NET and sourced items', async ({ page }) => {
  await loginAs(page, SEED.users.admin);
  await page.getByRole('link', { name: '職能資料庫' }).click();
  await page.getByRole('searchbox', { name: '搜尋職缺' }).fill('半導體製程整合工程師');
  await page.getByRole('link', { name: '半導體製程整合工程師' }).click();

  const main = page.locator('main');
  await expect(main).toContainText('2152');
  await expect(main).toContainText('17-2072.00');
  const items = page.getByTestId('profile-item');
  await expect(items).toHaveCount(4);
  for (const label of ['台灣職業分類', 'O*NET', '成功案例']) {
    await expect(page.getByTestId('profile-item').getByText(label, { exact: true }).first()).toBeVisible();
  }
});

test('pending AI suggestion is listed under 待確認 but not in the profile', async ({ page }) => {
  await loginAs(page, SEED.users.admin);
  await page.getByRole('link', { name: '職能資料庫' }).click();

  await page.getByRole('link', { name: '待確認' }).click();
  await expect(page.getByText('統計製程管制（SPC）')).toBeVisible();

  await page.getByRole('searchbox', { name: '搜尋職缺' }).fill('半導體製程整合工程師');
  await page.getByRole('link', { name: '半導體製程整合工程師' }).click();
  await expect(page.getByTestId('profile-item').filter({ hasText: '統計製程管制（SPC）' })).toHaveCount(0);
});

test('consultant can view but not edit', async ({ page }) => {
  await loginAs(page, SEED.users.amy);
  await page.goto('/admin/competency');
  await page.getByRole('searchbox', { name: '搜尋職缺' }).fill('半導體製程整合工程師');
  await page.getByRole('link', { name: '半導體製程整合工程師' }).click();
  await expect(page.getByTestId('profile-item')).toHaveCount(4);
  await expect(page.getByRole('button', { name: /編輯|新增|確認|刪除/ })).toHaveCount(0);
});
