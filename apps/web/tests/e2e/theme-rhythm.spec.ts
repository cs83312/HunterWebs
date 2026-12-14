// T032, T033 [US2] Page rhythm — 004 contracts/page-rhythm.md, FR-004, FR-007, quickstart Q7
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { fillAssessment, semiHsinchu, submit } from './assessment-helpers';

test.use({ consent: 'decline' });

/** Top-level surfaces in <main> (sections nested in another surface are ignored), then the footer. */
async function rhythm(page: Page) {
  return page.evaluate(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main section[data-surface]')).filter(
      (el) => !el.parentElement?.closest('section[data-surface]'),
    );
    const footer = document.querySelector<HTMLElement>('footer.site-footer');
    const ctaBands = Array.from(document.querySelectorAll('.cta-band'));
    const lastSection = sections.at(-1);
    return {
      surfaces: sections.map((s) => s.dataset.surface!),
      footer: footer?.dataset.surface ?? null,
      ctaCount: ctaBands.length,
      ctaIsLast: ctaBands.length === 0 || (!!lastSection && lastSection.contains(ctaBands[0])),
    };
  });
}

async function expectRhythm(page: Page, label: string) {
  const r = await rhythm(page);
  expect(r.surfaces.length, `${label}: no sections`).toBeGreaterThan(0);
  for (let i = 1; i < r.surfaces.length; i++) {
    expect(r.surfaces[i], `${label}: sections ${i - 1} and ${i} share "${r.surfaces[i]}" (${r.surfaces.join(' → ')})`).not.toBe(
      r.surfaces[i - 1],
    );
  }
  expect(r.footer, `${label}: footer surface`).toBe('dark');
  expect(r.surfaces.at(-1), `${label}: last section must differ from the dark footer`).not.toBe('dark');
  expect(r.ctaCount, `${label}: CTA bands`).toBeLessThanOrEqual(1);
  expect(r.ctaIsLast, `${label}: CTA band must be the last section before the footer`).toBe(true);
  expect(await page.locator('main .btn-primary:visible').count(), `${label}: primary buttons`).toBeLessThanOrEqual(1);
}

const PAGES = ['/', '/consultants', '/consultants/amy-lin', '/insights', '/aptitude', '/assessment', '/404-does-not-exist'];

for (const path of PAGES) {
  test(`${path} follows the page rhythm`, async ({ page }) => {
    await page.goto(path);
    await expectRhythm(page, path);
  });
}

test('a published article follows the page rhythm', async ({ page }) => {
  await page.goto('/insights');
  const first = page.getByTestId('article-item').first();
  test.skip((await first.count()) === 0, 'seed has no published article');
  await first.locator('a.title').click();
  await expectRhythm(page, page.url());
});

test('home: desktop hero is split with a dark example card', async ({ page, isMobile }) => {
  await page.goto('/');
  const card = page.getByTestId('reco-card');
  await expect(card).toContainText('示意');
  if (isMobile) return;
  const hero = page.locator('.hero-split');
  const cols = await hero.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(2);
});

test('assessment report sits in a dark section with on-dark booking links', async ({ page }) => {
  await page.goto('/assessment');
  await fillAssessment(page, semiHsinchu);
  await submit(page);
  const report = page.getByTestId('report');
  await expect(report).toBeVisible();
  await expect(page.locator('section[data-surface="dark"]').getByTestId('report')).toBeVisible();
  const booking = report.locator('a[data-booking]').first();
  await expect(booking).toHaveClass(/\bbtn-on-dark\b/);
  await expectRhythm(page, '/assessment (report)');
});

test('keyboard focus outline is visible on light, coral and dark backgrounds (R4, quickstart Q13)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard focus is checked on desktop');
  const outlineColor = async (sel: string) => {
    const el = page.locator(sel).first();
    await el.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    return el.evaluate((e) => getComputedStyle(e).outlineColor);
  };
  await page.goto('/');
  expect(await outlineColor('main a.btn-primary')).toBe('rgb(169, 88, 62)'); // coral-deep on canvas
  await page.goto('/consultants');
  expect(await outlineColor('.cta-band a.btn')).toBe('rgb(20, 20, 19)'); // ink on coral
  await page.goto('/assessment');
  await fillAssessment(page, semiHsinchu);
  await submit(page);
  await expect(page.getByTestId('report')).toBeVisible();
  expect(await outlineColor('section[data-surface="dark"] a[data-booking]')).toBe('rgb(250, 249, 245)'); // on-dark
});

// T054 Visual baselines. Snapshots are per OS (Playwright adds -win32 / -linux), so they only run on demand:
//   RUN_VISUAL=1 npx playwright test theme-rhythm -g "visual" [--update-snapshots]
test.describe('visual', () => {
  test.skip(!process.env.RUN_VISUAL, 'set RUN_VISUAL=1 to compare screenshots');
  for (const path of ['/', '/consultants', '/consultants/amy-lin', '/insights', '/assessment']) {
    test(`visual ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot({
        fullPage: true,
        maxDiffPixelRatio: 0.01,
        mask: [page.getByTestId('reco-name')],
        animations: 'disabled',
      });
    });
  }
});
