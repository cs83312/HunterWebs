// T047 [US3] Admin uses the same tokens without the public page rhythm — 004 FR-012, quickstart Q16
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import { loginAs } from './admin-helpers';
import { SEED } from '../support/db';

test.use({ consent: 'decline' });

test('login: sans headings, coral focus ring, no serious axe violations', async ({ page }) => {
  await page.goto('/admin/login');
  const h1Font = await page.locator('h1').evaluate((el) => getComputedStyle(el).fontFamily);
  expect(h1Font).not.toMatch(/^"?Noto Serif TC/);
  const email = page.getByLabel('Email');
  await email.focus();
  await expect(email).toHaveCSS('border-top-color', 'rgb(204, 120, 92)');
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('admin home: sans headings and no serious axe violations', async ({ page }) => {
  await loginAs(page, SEED.users.admin);
  const h1 = page.locator('h1').first();
  await expect(h1).toBeVisible();
  expect(await h1.evaluate((el) => getComputedStyle(el).fontFamily)).not.toMatch(/^"?Noto Serif TC/);
  expect(await page.locator('footer.site-footer[data-surface="dark"]').count()).toBe(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
