// T075 002 panic kit embedded on every public page; its events are forwarded as `panic_kit`
// (contracts/events.md, specs/002-panic-first-aid/contracts/events.md)
import { allEvents, expect, test } from './fixtures';

const PUBLIC_PAGES = ['/', '/consultants', '/consultants/amy-lin', '/assessment', '/aptitude', '/insights'];

for (const path of PUBLIC_PAGES) {
  test(`${path} embeds <panic-kit>`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('panic-kit')).toHaveCount(1);
  });
}

test.describe('event forwarding', () => {
  test.use({ consent: 'accept' });

  test('template copy is forwarded with whitelisted props only', async ({ page, context, capturedEvents, browserName }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.evaluate(() => (window as unknown as { PanicKit: { open(slug?: string): void } }).PanicKit.open('deadline-push'));
    await page.locator('panic-kit').getByRole('button', { name: '複製' }).first().click();

    await expect
      .poll(() => allEvents(capturedEvents).filter((e) => e.type === 'panic_kit' && e.props.action === 'template-copy'))
      .toHaveLength(1);
    const [event] = allEvents(capturedEvents).filter((e) => e.type === 'panic_kit' && e.props.action === 'template-copy');
    expect(Object.keys(event.props).sort()).toEqual(['action', 'slug', 'templateId']);
    expect(event.props.slug).toBe('deadline-push');
    expect(String(event.props.templateId)).toMatch(/^[a-z0-9._-]{1,40}$/);
  });
});
