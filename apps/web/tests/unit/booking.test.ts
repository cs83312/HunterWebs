// T019 [US1] Booking target resolution — FR-005, FR-034, edge cases (no/invalid LINE, paused)
import { describe, expect, it } from 'vitest';
import { resolveBooking } from '../../src/lib/booking';

const company = { lineUrl: 'https://line.me/R/ti/p/@hunterwebs', lineId: '@hunterwebs' };

describe('resolveBooking', () => {
  it('active consultant with a valid URL books the consultant', () => {
    expect(
      resolveBooking({ status: 'active', lineUrl: 'https://line.me/R/ti/p/@amy', lineId: '@amy' }, company),
    ).toEqual({ href: 'https://line.me/R/ti/p/@amy', lineId: '@amy', target: 'consultant' });
  });

  it('paused consultant falls back to the company LINE', () => {
    expect(
      resolveBooking({ status: 'paused', lineUrl: 'https://line.me/R/ti/p/@ben', lineId: '@ben' }, company),
    ).toEqual({ href: company.lineUrl, lineId: company.lineId, target: 'company' });
  });

  it('consultant without a LINE URL (david-huang) falls back to the company LINE', () => {
    expect(resolveBooking({ status: 'active', lineUrl: null, lineId: null }, company)).toEqual({
      href: company.lineUrl,
      lineId: company.lineId,
      target: 'company',
    });
  });

  it('null consultant (unknown / removed) falls back to the company LINE', () => {
    expect(resolveBooking(null, company)).toEqual({
      href: company.lineUrl,
      lineId: company.lineId,
      target: 'company',
    });
  });

  it('active consultant with a URL but no LINE ID still books the consultant', () => {
    const result = resolveBooking({ status: 'active', lineUrl: 'https://lin.ee/cathy01', lineId: null }, company);
    expect(result.target).toBe('consultant');
    expect(result.href).toBe('https://lin.ee/cathy01');
  });
});
