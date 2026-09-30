// Shared Playwright fixtures for HunterWebs e2e specs.
import { test as base, expect, type Page } from '@playwright/test';
import '../support/env';
import { resetDynamicTables } from '../support/db';

export type ConsentState = 'accept' | 'decline' | 'unset';

export interface CapturedBatch {
  visitorId: string;
  sessionId: string;
  events: Array<{ type: string; ts: string; path: string; props: Record<string, unknown> }>;
}

interface Fixtures {
  /** Tracking consent state set before any page script runs (localStorage `hw_consent`). */
  consent: ConsentState;
  /** Every body POSTed to /api/events during the test (requests still reach the server). */
  capturedEvents: CapturedBatch[];
  /** URLs of LINE pages the app tried to open; LINE itself is never contacted. */
  lineNav: string[];
}

export const test = base.extend<Fixtures>({
  consent: ['accept', { option: true }],

  page: async ({ page, consent }, use) => {
    await resetDynamicTables();
    if (consent !== 'unset') {
      const value = consent === 'accept' ? 'accepted' : 'declined';
      await page.addInitScript((v) => window.localStorage.setItem('hw_consent', v), value);
    }
    await use(page);
  },

  capturedEvents: async ({ page }, use) => {
    const batches: CapturedBatch[] = [];
    await page.route('**/api/events', async (route) => {
      const body = route.request().postData();
      if (body) batches.push(JSON.parse(body) as CapturedBatch);
      await route.continue();
    });
    await use(batches);
  },

  lineNav: async ({ page, context }, use) => {
    const opened: string[] = [];
    const handler = async (route: import('@playwright/test').Route) => {
      opened.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>LINE</body></html>' });
    };
    // Booking links may open in the same tab or a new one, so intercept on the whole context.
    await context.route('https://line.me/**', handler);
    await context.route('https://lin.ee/**', handler);
    void page;
    await use(opened);
  },
});

export { expect };

/** Flattened list of every event captured so far. */
export function allEvents(batches: CapturedBatch[]) {
  return batches.flatMap((b) => b.events);
}

/**
 * Counts user clicks made through the returned `click` helper and asserts the
 * budget at the end (SC-001: home → consultant LINE in ≤ 3 clicks).
 */
export function expectAtMostClicks(page: Page, n: number) {
  let clicks = 0;
  return {
    async click(locator: ReturnType<Page['locator']>) {
      clicks += 1;
      await locator.click();
    },
    get count() {
      return clicks;
    },
    assert() {
      expect(clicks, `expected at most ${n} clicks`).toBeLessThanOrEqual(n);
    },
  };
}
