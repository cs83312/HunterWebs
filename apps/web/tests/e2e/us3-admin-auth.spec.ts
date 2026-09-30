// T048 [US3] Admin access — quickstart 2.9, US3-4, FR-033
import { expect, test } from './fixtures';
import { loginAs } from './admin-helpers';
import { SEED } from '../support/db';

test.use({ consent: 'decline' });

test('unauthenticated /admin redirects to /admin/login', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
});

test('consultant sees 我的推薦名單 but not 匯出 / 顧問管理', async ({ page }) => {
  await loginAs(page, SEED.users.amy);
  const nav = page.getByRole('navigation');
  await expect(nav.getByRole('link', { name: '我的推薦名單' })).toBeVisible();
  await expect(nav.getByRole('link', { name: '匯出' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: '顧問管理' })).toHaveCount(0);
});

test('admin sees every section', async ({ page }) => {
  await loginAs(page, SEED.users.admin);
  const nav = page.getByRole('navigation');
  for (const name of ['我的推薦名單', '顧問管理', '匯出', '儀表板', '職能資料庫']) {
    await expect(nav.getByRole('link', { name })).toBeVisible();
  }
});

test('consultant cannot open admin-only pages by URL', async ({ page }) => {
  await loginAs(page, SEED.users.amy);
  for (const path of ['/admin/exports', '/admin/consultants']) {
    await page.goto(path);
    await expect(page.getByText(/沒有權限|403/)).toBeVisible();
  }
});
