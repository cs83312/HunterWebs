// Admin login helper for e2e specs (seeded accounts, password123).
import type { Page } from '@playwright/test';
import { TEST_PASSWORD } from '../support/db';

export async function loginAs(page: Page, email: string) {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('密碼').fill(TEST_PASSWORD);
  await page.getByRole('button', { name: '登入' }).click();
  await page.waitForURL(/\/admin(?!\/login)/);
}
