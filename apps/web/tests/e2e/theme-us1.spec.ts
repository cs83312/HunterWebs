// T015 [US1] Public pages use the HunterWeb 設計規範 theme — 004 FR-001..FR-011, quickstart Q8/Q10/Q11/Q15
import { expect, test } from './fixtures';

const PAGES = ['/', '/consultants', '/consultants/amy-lin', '/assessment', '/insights'];

test.use({ consent: 'decline' });

for (const path of PAGES) {
  test(`${path}: cream canvas, serif headings, 1.75 body line-height, ≤ 1 primary button`, async ({ page }) => {
    await page.goto(path);
    const s = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const h1 = getComputedStyle(document.querySelector('h1')!);
      return {
        bg: body.backgroundColor,
        ratio: parseFloat(body.lineHeight) / parseFloat(body.fontSize),
        h1Font: h1.fontFamily,
        h1Weight: h1.fontWeight,
      };
    });
    expect(s.bg).toBe('rgb(250, 249, 245)');
    expect(s.h1Font).toMatch(/^"?Noto Serif TC/);
    expect(s.h1Weight).toBe('400');
    expect(s.ratio).toBeCloseTo(1.75, 2);
    expect(await page.locator('.btn-primary:visible').count()).toBeLessThanOrEqual(1);
  });
}

test('no requests to Google Fonts', async ({ page }) => {
  const hosts: string[] = [];
  page.on('request', (r) => hosts.push(new URL(r.url()).host));
  for (const path of PAGES) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(hosts.filter((h) => h === 'fonts.googleapis.com' || h === 'fonts.gstatic.com')).toEqual([]);
});

test('consultant grid: 3 columns on desktop, 2 at 800px, 1 on mobile', async ({ page, isMobile }) => {
  const columns = async () =>
    page.locator('.grid').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  await page.goto('/consultants');
  if (isMobile) {
    expect(await columns()).toBe(1);
    return;
  }
  expect(await columns()).toBe(3);
  await page.setViewportSize({ width: 800, height: 800 });
  expect(await columns()).toBe(2);
});

test('consultant without a photo shows the first character of the name', async ({ page }) => {
  await page.goto('/consultants');
  const fallbacks = page.locator('.consultant-card .avatar-fallback');
  test.skip((await fallbacks.count()) === 0, 'seed has no consultant without a photo');
  for (const el of await fallbacks.all()) {
    const card = el.locator('xpath=ancestor::*[contains(@class,"consultant-card")]');
    const name = (await card.locator('h3').innerText()).trim();
    expect((await el.innerText()).trim()).toBe(name.charAt(0));
  }
});

test('consultant cards and pages show no email or phone number', async ({ page }) => {
  for (const path of ['/consultants', '/consultants/amy-lin']) {
    await page.goto(path);
    const text = await page.locator('main').innerText();
    expect(text, path).not.toMatch(/@[\w.-]+\.\w+/);
    expect(text, path).not.toMatch(/09\d{2}-?\d{3}-?\d{3}/);
  }
});
