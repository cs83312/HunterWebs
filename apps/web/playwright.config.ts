import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
// E2E_PORT: run against a fresh preview while `npm run dev` keeps 4321 (the dev toolbar would fail a11y checks).
const port = Number(process.env.E2E_PORT ?? 4321);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false, // specs share one local Supabase database
  workers: 1,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // @slow specs (rebuilds, full-flow scans) only run in the CI nightly job.
  grepInvert: process.env.RUN_SLOW ? undefined : /@slow/,
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
  },
  projects: [
    {
      name: 'mobile',
      use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, isMobile: true },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    env: { PREVIEW_PORT: String(port) },
    url: `http://localhost:${port}`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
});
