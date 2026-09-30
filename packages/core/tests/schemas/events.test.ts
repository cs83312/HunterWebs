// T023 [US1] Event whitelist — contracts/events.md, FR-024, constitution principle II
import { describe, expect, it } from 'vitest';
import { sanitizePath, validateEvent } from '../../schemas/events';
import { EVENT_TYPES, validEvent } from '../fixtures/events';

describe('validateEvent', () => {
  it.each(EVENT_TYPES)('accepts a valid %s event', (type) => {
    expect(validateEvent(validEvent(type))).toEqual({ ok: true });
  });

  it.each(EVENT_TYPES)('rejects %s with an extra prop', (type) => {
    const e = validEvent(type);
    e.props = { ...e.props, email: 'x' };
    expect(validateEvent(e).ok).toBe(false);
  });

  it('rejects an unknown event type', () => {
    const result = validateEvent({ ...validEvent('page_view'), type: 'form_submit' as never });
    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it.each([
    ['email as consultant', 'amy@x.com'],
    ['free text', '我想找工作'],
    ['uppercase', 'Amy-Lin'],
    ['too long', 'a'.repeat(41)],
  ])('rejects string values that are not slugs/codes (%s)', (_label, consultant) => {
    const e = validEvent('booking_click');
    e.props = { ...e.props, consultant };
    expect(validateEvent(e).ok).toBe(false);
  });

  it('accepts region codes (uppercase) in filter_apply', () => {
    const e = validEvent('filter_apply');
    e.props = { regions: ['KHH', 'TPE'], specialties: ['semi.packaging'], resultCount: 1 };
    expect(validateEvent(e).ok).toBe(true);
  });

  it('rejects enum values outside the contract', () => {
    const e = validEvent('booking_click');
    e.props = { consultant: 'amy-lin', from: 'email' };
    expect(validateEvent(e).ok).toBe(false);
  });

  it('booking_click accepts consultant "company"', () => {
    const e = validEvent('booking_click');
    e.props = { consultant: 'company', from: 'empty_filter' };
    expect(validateEvent(e).ok).toBe(true);
  });

  it('assessment_complete recCount must be 0..3', () => {
    const e = validEvent('assessment_complete');
    e.props = { setVersion: 1, recCount: 4, withContact: false };
    expect(validateEvent(e).ok).toBe(false);
  });
});

describe('sanitizePath', () => {
  it.each([
    ['/a?x=1#y', '/a'],
    ['/consultants/amy-lin?utm_source=fb', '/consultants/amy-lin'],
    ['/insights#top', '/insights'],
    ['/', '/'],
  ])('%s → %s', (input, expected) => {
    expect(sanitizePath(input)).toBe(expected);
  });
});
