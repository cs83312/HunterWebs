// T028 [US1] Directory filtering — quickstart 1.2, 1.3; US1-1..3
import { expect, test } from './fixtures';

test.describe('顧問目錄篩選', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/consultants');
  });

  const region = (page: import('@playwright/test').Page, name: string) =>
    page.getByRole('group', { name: '服務地區' }).getByRole('checkbox', { name });
  const specialty = (page: import('@playwright/test').Page, name: string) =>
    page.getByRole('group', { name: '專業領域' }).getByRole('checkbox', { name });
  const cards = (page: import('@playwright/test').Page) => page.getByTestId('consultant-card');

  test('shows all 5 active consultants initially', async ({ page }) => {
    await expect(cards(page)).toHaveCount(5);
    await expect(page.getByTestId('result-count')).toContainText('5 位');
  });

  test('region 高雄市 → only david-huang, count 1 位', async ({ page }) => {
    await region(page, '高雄市').check();
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toHaveAttribute('data-slug', 'david-huang');
    await expect(page.getByTestId('result-count')).toContainText('1 位');
  });

  test('region 新竹 + specialty 半導體 → only amy-lin', async ({ page }) => {
    await region(page, '新竹').check();
    await specialty(page, '半導體').check();
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toHaveAttribute('data-slug', 'amy-lin');
  });

  test('no match → empty state with clear + company LINE, clear restores 5', async ({ page }) => {
    await region(page, '高雄市').check();
    await specialty(page, '金融').check();
    await expect(cards(page)).toHaveCount(0);
    await expect(page.getByText('目前無完全符合的顧問')).toBeVisible();
    await expect(page.getByRole('link', { name: '聯繫公司官方 LINE' })).toHaveAttribute(
      'href',
      'https://line.me/R/ti/p/@hunterwebs',
    );
    await page.getByRole('button', { name: '清除篩選' }).click();
    await expect(cards(page)).toHaveCount(5);
  });
});
