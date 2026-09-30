// T060 [US5] Insights pages — quickstart 3.5, US5-1..4, FR-019..022
// Published articles are rendered at build time, so fixtures are inserted and the site rebuilt
// once for this file (@slow); category/label assertions run against the rebuilt pages.
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures';
import { insertArticle } from '../support/articles';
import { resetDynamicTables } from '../support/db';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test.describe.configure({ mode: 'serial' });

test.describe('@slow 產業專欄', () => {
  test.beforeAll(async () => {
    await resetDynamicTables();
    await insertArticle({ slug: 'fin-old', title: '金融舊文', category: 'finance', status: 'published', reviewer: 'admin', publishedAt: '2026-09-01T00:00:00Z' });
    await insertArticle({ slug: 'fin-new', title: '金融新文', category: 'finance', status: 'published', reviewer: 'admin', publishedAt: '2026-10-01T00:00:00Z' });
    await insertArticle({ slug: 'tech-one', title: '科技文章', category: 'tech', status: 'published', reviewer: 'admin', publishedAt: '2026-09-15T00:00:00Z' });
    await insertArticle({
      slug: 'ai-one',
      title: 'AI 協作文章',
      category: 'tech',
      author: 'amy',
      aiAssisted: true,
      status: 'published',
      reviewer: 'admin',
      publishedAt: '2026-09-20T00:00:00Z',
      sources: ['https://www.example.com/a', 'https://www.example.com/b'],
    });
    await insertArticle({ slug: 'secret-draft', title: '草稿', category: 'tech', status: 'draft' });
    execSync('npm run build', { cwd: webRoot, stdio: 'inherit' });
  });

  // The fixture resets tables before each test; the built pages are what matter here.

  test('金融 category lists only finance articles, newest first', async ({ page }) => {
    await page.goto('/insights');
    // exact: the fixture titles 金融新文 / 金融舊文 also contain 金融
    await page.getByRole('link', { name: '金融', exact: true }).click();
    const items = page.getByTestId('article-item');
    await expect(items).toHaveCount(2);
    expect(await items.evaluateAll((els) => els.map((e) => e.getAttribute('data-slug')))).toEqual(['fin-new', 'fin-old']);
  });

  test('source links open in a new tab with noopener', async ({ page }) => {
    await page.goto('/insights/ai-one');
    const links = page.getByTestId('sources').getByRole('link');
    await expect(links).toHaveCount(2);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
    }
  });

  test('AI article shows 「AI 協作撰寫、經 ○○ 審閱」 with the reviewer name', async ({ page }) => {
    await page.goto('/insights/ai-one');
    await expect(page.getByTestId('ai-label')).toHaveText(/^AI 協作撰寫、經 .+ 審閱$/);
  });

  test('article page links to the assessment and the directory (FR-022)', async ({ page }) => {
    await page.goto('/insights/tech-one');
    await expect(page.locator('main a[href="/assessment"]').first()).toBeVisible();
    await expect(page.locator('main a[href="/consultants"]').first()).toBeVisible();
  });

  test('draft is not published (404)', async ({ page }) => {
    const res = await page.goto('/insights/secret-draft');
    expect(res?.status()).toBe(404);
  });
});
