// T022 [US1] Consent-gated tracking — FR-025, constitution principle II
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush, getConsent, getVisitorId, setConsent, track } from '../../src/lib/analytics';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let beacon: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  beacon = vi.fn(() => true);
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
});

afterEach(() => vi.restoreAllMocks());

const bookingClick = { type: 'booking_click', props: { consultant: 'amy-lin', from: 'profile' } } as const;

describe('consent gate', () => {
  it('starts as unset', () => {
    expect(getConsent()).toBe('unset');
  });

  it('before consent: track sends nothing and creates no visitorId', async () => {
    track(bookingClick);
    await flush();
    expect(beacon).not.toHaveBeenCalled();
    expect(getVisitorId()).toBeNull();
    expect(Object.keys(window.localStorage)).not.toContain('hw_visitor');
  });

  it('after decline: track sends nothing and creates no visitorId', async () => {
    setConsent('declined');
    track(bookingClick);
    await flush();
    expect(beacon).not.toHaveBeenCalled();
    expect(getVisitorId()).toBeNull();
  });

  it('after accept: creates a UUID visitorId persisted in localStorage', () => {
    setConsent('accepted');
    const id = getVisitorId();
    expect(id).toMatch(UUID);
    expect(getVisitorId()).toBe(id);
    expect(Object.values(window.localStorage)).toContain(id);
  });

  it('after accept: events from one page go out as one batch to /api/events', async () => {
    setConsent('accepted');
    track(bookingClick);
    track({ type: 'page_view', props: { pageKind: 'consultant', ref: 'amy-lin' } });
    await flush();
    expect(beacon).toHaveBeenCalledTimes(1);
    const [url, body] = beacon.mock.calls[0] as [string, Blob | string];
    expect(url).toBe('/api/events');
    const payload = JSON.parse(typeof body === 'string' ? body : await body.text());
    expect(payload.visitorId).toBe(getVisitorId());
    expect(payload.sessionId).toMatch(UUID);
    expect(payload.events.map((e: { type: string }) => e.type)).toEqual(['booking_click', 'page_view']);
  });

  it('persists the choice under localStorage key hw_consent', () => {
    setConsent('declined');
    expect(window.localStorage.getItem('hw_consent')).toBe('declined');
    setConsent('accepted');
    expect(window.localStorage.getItem('hw_consent')).toBe('accepted');
  });
});
