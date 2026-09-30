// T039 [US2] POST /api/assessments — contracts/http-api.md, FR-010..014, FR-012
import { beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAssessmentsHandler } from '../../src/server/assessments';
import { resetDynamicTables, SEED, serviceClient } from '../support/db';

const Q = SEED.assessmentQuestions;
const allowAll = { check: async () => true };

function answers(over: Partial<Record<keyof typeof Q, unknown>> = {}) {
  const a = { specialty: ['semi.advanced-process'], years: 10, region: 'HSZ', direction: 'deepen', ...over };
  return { [Q.specialty]: a.specialty, [Q.years]: a.years, [Q.region]: a.region, [Q.direction]: a.direction };
}

function post(body: unknown) {
  return new Request('http://localhost/api/assessments', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
    body: JSON.stringify(body),
  });
}

const handler = (db: SupabaseClient = serviceClient()) =>
  createAssessmentsHandler({ db, now: () => new Date('2026-10-05T02:00:00Z'), rateLimiter: allowAll });

const db = serviceClient();
const countContacts = async () =>
  (await db.schema('private').from('contacts').select('*', { count: 'exact', head: true })).count;

beforeEach(() => resetDynamicTables());

describe('POST /api/assessments', () => {
  it('201 with report and amy-lin first for 半導體製程 / 10 年 / 新竹', async () => {
    const res = await handler()(post({ setId: SEED.questionSets.assessmentV1, answers: answers() }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.assessmentId).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.report.positioning).toBeTruthy();
    expect(body.report.directions.length).toBeGreaterThan(0);
    expect(body.fallback).toBeNull();
    expect(body.recommendations[0]).toMatchObject({
      slug: 'amy-lin',
      name: '林雅婷',
      reasons: ['專精半導體・先進製程', '服務新竹'],
      booking: { lineUrl: 'https://line.me/R/ti/p/@amy', lineId: '@amy' },
    });
    expect(body.recommendations.length).toBeLessThanOrEqual(3);
  });

  it('422 missing_required lists the missing question ids', async () => {
    const a = answers();
    delete a[Q.region];
    const res = await handler()(post({ setId: SEED.questionSets.assessmentV1, answers: a }));
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe('missing_required');
    expect(Object.keys(error.fields)).toEqual([Q.region]);
    expect(error.message).toMatch(/[一-鿿]/);
  });

  it('422 consent_required when contact is given without consentVersion', async () => {
    const res = await handler()(
      post({ setId: SEED.questionSets.assessmentV1, answers: answers(), contact: { email: 'a@example.com' } }),
    );
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('consent_required');
    expect(await countContacts()).toBe(0);
  });

  it('422 consent_required when consentVersion is not the current terms version', async () => {
    const res = await handler()(
      post({
        setId: SEED.questionSets.assessmentV1,
        answers: answers(),
        contact: { email: 'a@example.com', consentVersion: '2025-01-01' },
      }),
    );
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('consent_required');
  });

  it('422 pii_in_answers when an answer contains an email', async () => {
    const res = await handler()(
      post({ setId: SEED.questionSets.assessmentV1, answers: answers({ direction: '請寄 amy@example.com' }) }),
    );
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('pii_in_answers');
  });

  it('409 set_retired for a retired question set', async () => {
    const res = await handler()(post({ setId: SEED.questionSets.assessmentRetired, answers: answers() }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('set_retired');
  });

  it('503 store_unavailable when the database fails', async () => {
    const broken = new Proxy(serviceClient(), {
      get(target, prop) {
        if (prop === 'from' || prop === 'schema' || prop === 'rpc') {
          return () => {
            throw new Error('connect ECONNREFUSED');
          };
        }
        return Reflect.get(target, prop);
      },
    });
    const res = await handler(broken)(post({ setId: SEED.questionSets.assessmentV1, answers: answers() }));
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('store_unavailable');
  });

  it('no consultant above min_score → fallback booking is the company LINE', async () => {
    const res = await handler()(
      post({ setId: SEED.questionSets.assessmentV1, answers: answers({ specialty: ['finance'], region: 'KHH', years: 20 }) }),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.recommendations).toEqual([]);
    expect(body.fallback.reason).toMatch(/[一-鿿]/);
    expect(body.fallback.booking.lineUrl).toBe(SEED.companyLine.lineUrl);
  });

  it('same body twice → identical recommendations (FR-012)', async () => {
    const body = { setId: SEED.questionSets.assessmentV1, answers: answers({ specialty: ['semi'], region: 'TPE', years: 5 }) };
    const a = await (await handler()(post(body))).json();
    const b = await (await handler()(post(body))).json();
    expect(b.recommendations).toEqual(a.recommendations);
  });

  it('with consented contact → one private.contacts row with consent version and timestamp', async () => {
    const res = await handler()(
      post({
        setId: SEED.questionSets.assessmentV1,
        answers: answers(),
        contact: { name: '王小明', email: 'wang@example.com', phone: null, lineId: null, consentVersion: SEED.consentVersion },
      }),
    );
    expect(res.status).toBe(201);
    const { assessmentId } = await res.json();
    const { data } = await db.schema('private').from('contacts').select('*').eq('assessment_id', assessmentId);
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ email: 'wang@example.com', consent_version: SEED.consentVersion });
    expect(data![0].consented_at).toBeTruthy();
  });

  it('without contact → no private.contacts row', async () => {
    await handler()(post({ setId: SEED.questionSets.assessmentV1, answers: answers() }));
    expect(await countContacts()).toBe(0);
  });

  it('assessments.answers never contains contact data', async () => {
    const res = await handler()(
      post({
        setId: SEED.questionSets.assessmentV1,
        answers: answers(),
        contact: { name: '王小明', email: 'wang@example.com', consentVersion: SEED.consentVersion },
      }),
    );
    const { assessmentId } = await res.json();
    const { data } = await db.from('assessments').select('answers').eq('id', assessmentId).single();
    const stored = JSON.stringify(data!.answers);
    expect(stored).not.toContain('wang@example.com');
    expect(stored).not.toContain('王小明');
  });

  it('stores recommendations with rank and reasons', async () => {
    const { assessmentId } = await (await handler()(post({ setId: SEED.questionSets.assessmentV1, answers: answers() }))).json();
    const { data } = await db
      .from('assessment_recommendations')
      .select('consultant_id, rank, reasons')
      .eq('assessment_id', assessmentId)
      .order('rank');
    expect(data![0]).toMatchObject({ consultant_id: SEED.consultantIds['amy-lin'], rank: 1 });
  });
});
