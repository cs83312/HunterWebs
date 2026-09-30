// T050 [US3] Admin pauses a consultant — FR-034, US3
import { expect, test } from './fixtures';
import { loginAs } from './admin-helpers';
import { SEED, serviceClient } from '../support/db';

test.use({ consent: 'decline' });

test.afterEach(async () => {
  await serviceClient().from('consultants').update({ status: 'active' }).eq('slug', 'cathy-wu');
});

test('admin toggles cathy to paused; status saved and rebuild announced', async ({ page }) => {
  await loginAs(page, SEED.users.admin);
  await page.getByRole('link', { name: '顧問管理' }).click();
  await page.getByRole('switch', { name: '吳佳穎 上線中' }).click();

  await expect(page.getByRole('status')).toContainText('5 分鐘內');
  await expect
    .poll(async () => (await serviceClient().from('consultants').select('status').eq('slug', 'cathy-wu').single()).data?.status)
    .toBe('paused');
});

test('consultant has no status controls', async ({ page }) => {
  await loginAs(page, SEED.users.amy);
  await page.goto('/admin/consultants');
  await expect(page.getByRole('switch')).toHaveCount(0);
});
