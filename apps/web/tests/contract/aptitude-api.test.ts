// T053 [US4] POST /api/aptitude — http-api.md, FR-015, FR-017, US4-3
import { beforeEach, describe, expect, it } from 'vitest';
import { createAptitudeHandler } from '../../src/server/aptitude';
import { resetDynamicTables, SEED, serviceClient } from '../support/db';

const allowAll = { check: async () => true };
const qid = (n: number) => `b2000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`;
const answers = (v = 4) => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [qid(i + 1), v]));

function post(body: unknown) {
  return new Request('http://localhost/api/aptitude', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.11' },
    body: JSON.stringify(body),
  });
}

const db = serviceClient();
const handler = () => createAptitudeHandler({ db, now: () => new Date('2026-10-05T02:00:00Z'), rateLimiter: allowAll });

beforeEach(() => resetDynamicTables());

describe('POST /api/aptitude', () => {
  it('201 with ≥3 dimension scores, ≥3 jobs and company booking', async () => {
    const res = await handler()(post({ setId: SEED.questionSets.aptitudeV1, answers: answers() }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(Object.keys(body.scores).length).toBeGreaterThanOrEqual(3);
    for (const s of Object.values(body.scores) as number[]) expect(s).toBeGreaterThanOrEqual(0);
    expect(body.suggestedJobs.length).toBeGreaterThanOrEqual(3);
    expect(body.booking.lineUrl).toBe(SEED.companyLine.lineUrl);
  });

  it.each([
    ['contact', { contact: { email: 'a@example.com', consentVersion: SEED.consentVersion } }],
    ['source', { source: { utmSource: 'fb' } }],
  ])('422 unexpected_field when the body carries %s', async (_l, extra) => {
    const res = await handler()(post({ setId: SEED.questionSets.aptitudeV1, answers: answers(), ...extra }));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('unexpected_field');
  });

  it('422 missing_required for unanswered items', async () => {
    const a = answers();
    delete a[qid(7)];
    const res = await handler()(post({ setId: SEED.questionSets.aptitudeV1, answers: a }));
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe('missing_required');
    expect(Object.keys(error.fields)).toEqual([qid(7)]);
  });

  it('409 set_retired for a non-published set', async () => {
    const res = await handler()(post({ setId: SEED.questionSets.assessmentRetired, answers: answers() }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('set_retired');
  });

  it('stores one de-identified result: date only, no visitor/session/source columns', async () => {
    await handler()(post({ setId: SEED.questionSets.aptitudeV1, answers: answers() }));
    const { data } = await db.from('aptitude_results').select('*');
    expect(data).toHaveLength(1);
    expect(data![0].created_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const col of ['visitor_id', 'session_id', 'source', 'ip']) expect(data![0]).not.toHaveProperty(col);
  });
});
