// T047 [US3] POST /api/exports auth + no-PII guarantee — http-api.md, US3-3, FR-036, constitution II
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createExportsHandler } from '../../src/server/exports';
import { accessTokenFor, resetDynamicTables, SEED, serviceClient } from '../support/db';

const KINDS = ['daily_metrics', 'assessment_stats', 'aptitude_stats', 'b2b_report'] as const;
const PII_COLUMNS = ['email', 'phone', 'name', 'line_id'];
const SEEKER_EMAIL = 'seeker-export-check@example.com';
const SEEKER_NAME = '匯出測試者';

let adminToken: string;
let amyToken: string;

function post(body: unknown, token?: string) {
  return new Request('http://localhost/api/exports', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}

function makeHandler() {
  const sheets = {
    writeTab: vi.fn(async (tab: string, _rows: unknown[][]) => ({
      sheetUrl: `https://docs.google.com/spreadsheets/d/test-sheet/edit#${tab}`,
    })),
  };
  const handler = createExportsHandler({ db: serviceClient(), sheets, now: () => new Date('2026-10-31T02:00:00Z') });
  return { handler, sheets };
}

const range = { from: '2026-10-01', to: '2026-10-31' };

beforeAll(async () => {
  adminToken = await accessTokenFor(SEED.users.admin);
  amyToken = await accessTokenFor(SEED.users.amy);
});

beforeEach(async () => {
  await resetDynamicTables();
  // A consented contact exists; no export may ever contain it.
  const db = serviceClient();
  const { data: a } = await db
    .from('assessments')
    .insert({
      set_id: SEED.questionSets.assessmentV1,
      answers: {},
      report: { positioning: 'x', directions: ['y'] },
      fallback_to_company: false,
      created_at: '2026-10-10T02:00:00Z',
    })
    .select('id')
    .single();
  await db.schema('private').from('contacts').insert({
    assessment_id: a!.id,
    name: SEEKER_NAME,
    email: SEEKER_EMAIL,
    consent_version: SEED.consentVersion,
    consented_at: '2026-10-10T02:00:00Z',
    last_interaction_at: '2026-10-10T02:00:00Z',
  });
  await db.schema('analytics').from('daily_metrics').insert([
    { day: '2026-10-10', metric: 'visits', dim_key: 'all', dim_value: 'all', value: 40 },
    { day: '2026-10-10', metric: 'booking_click', dim_key: 'consultant', dim_value: 'amy-lin', value: 6 },
  ]);
});

describe('POST /api/exports — auth', () => {
  it('401 without a token', async () => {
    const { handler } = makeHandler();
    const res = await handler(post({ kind: 'daily_metrics', ...range, target: 'csv' }));
    expect(res.status).toBe(401);
  });

  it('403 for a consultant', async () => {
    const { handler } = makeHandler();
    const res = await handler(post({ kind: 'daily_metrics', ...range, target: 'csv' }, amyToken));
    expect(res.status).toBe(403);
  });

  it('admin CSV: 200 text/csv with Chinese header names', async () => {
    const { handler } = makeHandler();
    const res = await handler(post({ kind: 'daily_metrics', ...range, target: 'csv' }, adminToken));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/csv/);
    const [header] = (await res.text()).split(/\r?\n/);
    expect(header).toMatch(/[一-鿿]/);
  });

  it('admin sheet: writes a tab and returns sheetUrl', async () => {
    const { handler, sheets } = makeHandler();
    const res = await handler(post({ kind: 'daily_metrics', ...range, target: 'sheet' }, adminToken));
    expect(res.status).toBe(200);
    expect(sheets.writeTab).toHaveBeenCalledTimes(1);
    expect((await res.json()).sheetUrl).toMatch(/^https:\/\/docs\.google\.com\//);
  });
});

describe('POST /api/exports — never contains personal data', () => {
  it.each(KINDS)('%s (csv) has no PII columns or values', async (kind) => {
    const { handler } = makeHandler();
    const res = await handler(post({ kind, ...range, target: 'csv' }, adminToken));
    expect(res.status).toBe(200);
    const text = await res.text();
    const header = text.split(/\r?\n/)[0].toLowerCase().split(',');
    for (const col of PII_COLUMNS) expect(header).not.toContain(col);
    expect(text).not.toContain(SEEKER_EMAIL);
    expect(text).not.toContain(SEEKER_NAME);
  });

  it.each(KINDS)('%s (sheet) sends no PII to Google Sheets', async (kind) => {
    const { handler, sheets } = makeHandler();
    await handler(post({ kind, ...range, target: 'sheet' }, adminToken));
    const sent = JSON.stringify(sheets.writeTab.mock.calls);
    expect(sent).not.toContain(SEEKER_EMAIL);
    expect(sent).not.toContain(SEEKER_NAME);
  });
});
