// T073 @slow Privacy scan across analytics and exports — SC-008, constitution principle II
import { expect, test } from './fixtures';
import { fillAssessment, semiHsinchu, submit } from './assessment-helpers';
import { accessTokenFor, listEvents, SEED, serviceClient } from '../support/db';

const EMAIL = 'privacy-scan@example.com';
const PHONE = '0912-345-678';
const NAME = '隱私掃描測試者';

test.use({ consent: 'accept' });

test('@slow no personal data reaches analytics or any export', async ({ page }) => {
  // Imported lazily so missing implementations fail only this spec, not e2e collection.
  const { containsPii } = await import('../../../../packages/core/privacy/pii');
  const { createExportsHandler } = await import('../../src/server/exports');
  const { aggregateDay } = await import('../../../../jobs/nightly/src/aggregate');

  // US1: browse + book
  await page.goto('/consultants?utm_source=fb&utm_campaign=privacy-scan');
  await page.goto('/consultants/amy-lin');
  await page.getByRole('link', { name: '預約服務' }).first().click();

  // US2: assessment WITH consented contact
  await page.goto('/assessment');
  await fillAssessment(page, semiHsinchu);
  await page.getByLabel('姓名').fill(NAME);
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('電話').fill(PHONE);
  await page.getByRole('checkbox', { name: /同意/ }).check();
  await submit(page);
  await expect(page.getByTestId('report')).toBeVisible();

  // US6: aggregate + export everything
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
  await aggregateDay(serviceClient(), day);

  const token = await accessTokenFor(SEED.users.admin);
  const sheets = { writeTab: async () => ({ sheetUrl: 'https://docs.google.com/spreadsheets/d/x/edit' }) };
  const exportsHandler = createExportsHandler({ db: serviceClient(), sheets, now: () => new Date() });
  const exported: string[] = [];
  for (const kind of ['daily_metrics', 'assessment_stats', 'aptitude_stats', 'b2b_report']) {
    const res = await exportsHandler(
      new Request('http://localhost/api/exports', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ kind, from: day, to: day, target: 'csv' }),
      }),
    );
    expect(res.status).toBe(200);
    exported.push(await res.text());
  }

  const { data: metrics } = await serviceClient().schema('analytics').from('daily_metrics').select('*');
  const haystacks = [
    ...(await listEvents()).map((e) => JSON.stringify(e.props)),
    ...(metrics ?? []).map((m) => JSON.stringify(m)),
    ...exported,
  ];

  // The contact really was stored (so the scan is meaningful)…
  const { count } = await serviceClient().schema('private').from('contacts').select('*', { count: 'exact', head: true });
  expect(count).toBe(1);

  // …and none of it leaked.
  for (const text of haystacks) {
    expect(containsPii(text), text.slice(0, 200)).toBe(false);
    expect(text).not.toContain(EMAIL);
    expect(text).not.toContain(NAME);
  }
});
