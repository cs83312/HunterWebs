// T024 [US1] POST /api/events — contracts/http-api.md, contracts/events.md
import { beforeEach, describe, expect, it } from 'vitest';
import { createEventsHandler } from '../../src/server/events';
import { listEvents, resetDynamicTables, serviceClient } from '../support/db';
import { validEvent } from '../../../../packages/core/tests/fixtures/events';

const allowAll = { check: async () => true };
const denyAll = { check: async () => false };

const visitorId = '9b2c8f3e-4a1d-4c6e-9f00-0a1b2c3d4e5f';
const sessionId = '1f0e2d3c-4b5a-4968-8776-655443322110';

function post(body: unknown) {
  return new Request('http://localhost/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7' },
    body: JSON.stringify(body),
  });
}

const handler = (rateLimiter = allowAll) =>
  createEventsHandler({ db: serviceClient(), now: () => new Date('2026-10-05T02:00:00Z'), rateLimiter });

beforeEach(() => resetDynamicTables());

describe('POST /api/events', () => {
  it('stores a valid batch and returns 204', async () => {
    const res = await handler()(
      post({ visitorId, sessionId, events: [validEvent('page_view'), validEvent('booking_click')] }),
    );
    expect(res.status).toBe(204);
    const rows = await listEvents();
    expect(rows.map((r) => r.type)).toEqual(['page_view', 'booking_click']);
    expect(rows[1]).toMatchObject({
      visitor_id: visitorId,
      session_id: sessionId,
      props: { consultant: 'amy-lin', from: 'profile' },
    });
  });

  it('drops only the invalid events of a mixed batch', async () => {
    const bad = validEvent('booking_click');
    bad.props = { consultant: 'amy@x.com', from: 'profile' };
    const res = await handler()(post({ visitorId, sessionId, events: [validEvent('page_view'), bad] }));
    expect(res.status).toBe(204);
    expect((await listEvents()).map((r) => r.type)).toEqual(['page_view']);
  });

  it('strips query and hash from path before storing', async () => {
    await handler()(
      post({
        visitorId,
        sessionId,
        events: [validEvent('page_view', { path: '/consultants/amy-lin?utm_source=fb&email=a@b.com#x' })],
      }),
    );
    expect((await listEvents())[0].path).toBe('/consultants/amy-lin');
  });

  it('rejects more than 20 events with 422 too_many_events', async () => {
    const events = Array.from({ length: 21 }, () => validEvent('page_view'));
    const res = await handler()(post({ visitorId, sessionId, events }));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('too_many_events');
    expect(await listEvents()).toEqual([]);
  });

  it('returns 429 rate_limited when the limiter refuses', async () => {
    const res = await handler(denyAll)(post({ visitorId, sessionId, events: [validEvent('page_view')] }));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error.code).toBe('rate_limited');
    expect(body.error.message).toMatch(/[一-鿿]/);
  });

  it('stored rows only contain analytics.events columns (no extra data)', async () => {
    await handler()(post({ visitorId, sessionId, events: [validEvent('booking_click')] }));
    const [row] = await listEvents();
    expect(Object.keys(row).sort()).toEqual(
      [
        'id',
        'ts',
        'visitor_id',
        'session_id',
        'type',
        'path',
        'props',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'referrer_host',
      ].sort(),
    );
  });

  it('copies first-touch utm fields onto every row', async () => {
    await handler()(
      post({
        visitorId,
        sessionId,
        source: { utmSource: 'fb', utmMedium: 'cpc', utmCampaign: 'semi-q4', referrerHost: 'facebook.com' },
        events: [validEvent('page_view'), validEvent('booking_click')],
      }),
    );
    for (const row of await listEvents()) {
      expect(row).toMatchObject({
        utm_source: 'fb',
        utm_medium: 'cpc',
        utm_campaign: 'semi-q4',
        referrer_host: 'facebook.com',
      });
    }
  });
});
