// T044 [US2] Contact consent — quickstart 2.4, US2-6, US2-7, FR-014
import { expect, test } from './fixtures';
import { fillAssessment, semiHsinchu, submit } from './assessment-helpers';

test.describe('聯絡資料同意', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/assessment');
    await fillAssessment(page, semiHsinchu);
  });

  test('email without consent → hint shown and nothing is POSTed', async ({ page }) => {
    const posts: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/api/assessments')) posts.push(r.url());
    });
    await page.getByLabel('Email').fill('wang@example.com');
    await submit(page);
    await expect(page.getByText('需勾選同意或清除聯絡資訊')).toBeVisible();
    await expect(page.getByTestId('report')).toHaveCount(0);
    expect(posts).toEqual([]);
  });

  test('email with consent → submits and shows the report', async ({ page }) => {
    await page.getByLabel('Email').fill('wang@example.com');
    await page.getByRole('checkbox', { name: /同意/ }).check();
    await submit(page);
    await expect(page.getByTestId('report')).toBeVisible();
  });

  test('no contact at all → full report without any consent step', async ({ page }) => {
    await submit(page);
    await expect(page.getByTestId('report')).toBeVisible();
    await expect(page.getByTestId('recommendation').first()).toBeVisible();
  });
});
