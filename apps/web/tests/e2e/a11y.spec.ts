// T074 Accessibility and touch targets — constitution principle VI
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const PAGES = ['/', '/consultants', '/consultants/amy-lin', '/assessment', '/insights', '/aptitude'];

test.use({ consent: 'decline' });

for (const path of PAGES) {
  test(`${path} has no serious/critical axe violations`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test('mobile: buttons and booking links are at least 48×48', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch target budget applies to the mobile project');
  for (const path of PAGES) {
    await page.goto(path);
    const targets = page.locator('button:visible, a:visible:has-text("預約服務")');
    for (const el of await targets.all()) {
      const box = await el.boundingBox();
      if (!box) continue;
      const label = (await el.innerText()).trim() || (await el.getAttribute('aria-label')) || '(unnamed)';
      expect(box.width, `${path} "${label}" width`).toBeGreaterThanOrEqual(48);
      expect(box.height, `${path} "${label}" height`).toBeGreaterThanOrEqual(48);
    }
  }
});

test('prefers-reduced-motion: no CSS transitions or animations run', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of PAGES) {
    await page.goto(path);
    const moving = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('body *'))
        .filter((el) => {
          const s = getComputedStyle(el);
          const dur = (v: string) => v.split(',').some((d) => parseFloat(d) > 0);
          return dur(s.transitionDuration) || (s.animationName !== 'none' && dur(s.animationDuration));
        })
        .map((el) => el.tagName.toLowerCase() + (el.className ? `.${String(el.className).split(' ')[0]}` : '')),
    );
    expect(moving, path).toEqual([]);
  }
});
