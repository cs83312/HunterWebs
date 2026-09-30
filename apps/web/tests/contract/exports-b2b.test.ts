// T064 [US6] B2B report masking — http-api.md /api/exports b2b_report, SC-008, US6-3
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createExportsHandler } from '../../src/server/exports';
import { accessTokenFor, resetDynamicTables, SEED, serviceClient } from '../support/db';

let adminToken: string;
const range = { from: '2026-10-01', to: '2026-10-31' };

function post(body: unknown) {
  return new Request('http://localhost/api/exports', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${adminToken}` },
    body: JSON.stringify(body),
  });
}

function makeHandler() {
  const sheets = { writeTab: vi.fn(async (tab: string) => ({ sheetUrl: `https://docs.google.com/spreadsheets/d/x/edit#${tab}` })) };
  return { sheets, handler: createExportsHandler({ db: serviceClient(), sheets, now: () => new Date('2026-10-31T02:00:00Z') }) };
}

beforeAll(async () => {
  adminToken = await accessTokenFor(SEED.users.admin);
});

beforeEach(async () => {
  await resetDynamicTables();
  await serviceClient()
    .schema('analytics')
    .from('daily_metrics')
    .insert([
      { day: '2026-10-10', metric: 'booking_click', dim_key: 'campaign', dim_value: 'tiny-campaign', value: 3 },
      { day: '2026-10-10', metric: 'booking_click', dim_key: 'campaign', dim_value: 'big-campaign', value: 12 },
      { day: '2026-10-10', metric: 'visits', dim_key: 'campaign', dim_value: 'big-campaign', value: 400 },
    ]);
});

describe('b2b_report', () => {
  it('masks counts under 5 as "<5" and keeps larger counts', async () => {
    const { handler } = makeHandler();
    const res = await handler(post({ kind: 'b2b_report', ...range, target: 'csv' }));
    expect(res.status).toBe(200);
    const lines = (await res.text()).split(/\r?\n/);
    const tiny = lines.find((l) => l.includes('tiny-campaign'))!;
    const big = lines.find((l) => l.includes('big-campaign'))!;
    expect(tiny).toContain('<5');
    expect(tiny).not.toMatch(/(^|,)3(,|$)/);
    expect(big).toMatch(/(^|,)12(,|$)/);
  });

  it('contains no visitor or session identifiers', async () => {
    const { handler } = makeHandler();
    const text = await (await handler(post({ kind: 'b2b_report', ...range, target: 'csv' }))).text();
    expect(text).not.toMatch(/visitor_id|session_id/i);
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  });

  it('sheet export uses a tab named b2b_YYYY-MM', async () => {
    const { handler, sheets } = makeHandler();
    await handler(post({ kind: 'b2b_report', ...range, target: 'sheet' }));
    expect(sheets.writeTab.mock.calls[0][0]).toMatch(/^b2b_\d{4}-\d{2}$/);
  });
});
