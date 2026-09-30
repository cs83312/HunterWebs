// T036 [US2] POST /api/assessments request schema — http-api.md, FR-014
import { describe, expect, it } from 'vitest';
import { AssessmentRequest } from '../../schemas/assessment';

const base = {
  setId: 'b0000000-0000-0000-0000-000000000001',
  answers: { 'b1000000-0000-0000-0000-000000000001': ['semi'] },
};

const contact = (c: Record<string, unknown>) => ({ ...base, contact: { name: null, email: null, phone: null, lineId: null, ...c } });

describe('AssessmentRequest', () => {
  it('contact may be omitted', () => {
    expect(AssessmentRequest.safeParse(base).success).toBe(true);
  });

  it('contact may be null', () => {
    expect(AssessmentRequest.safeParse({ ...base, contact: null }).success).toBe(true);
  });

  it('contact needs at least one of name/email/phone/lineId', () => {
    expect(AssessmentRequest.safeParse(contact({ consentVersion: '2026-10-01' })).success).toBe(false);
  });

  it('contact requires consentVersion', () => {
    expect(AssessmentRequest.safeParse(contact({ email: 'a@b.com' })).success).toBe(false);
    expect(AssessmentRequest.safeParse(contact({ email: 'a@b.com', consentVersion: '2026-10-01' })).success).toBe(true);
  });

  it.each([
    ['name', { name: '王小明' }],
    ['phone', { phone: '0912345678' }],
    ['lineId', { lineId: '@wang' }],
  ])('any single field (%s) plus consent is enough', (_l, c) => {
    expect(AssessmentRequest.safeParse(contact({ ...c, consentVersion: '2026-10-01' })).success).toBe(true);
  });

  it('invalid email gives a Chinese error message', () => {
    const r = AssessmentRequest.safeParse(contact({ email: 'not-an-email', consentVersion: '2026-10-01' }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message).join()).toMatch(/[一-鿿]/);
  });

  it('source is optional and only allows the four known keys', () => {
    expect(
      AssessmentRequest.safeParse({
        ...base,
        source: { utmSource: 'fb', utmMedium: 'cpc', utmCampaign: 'semi-q4', referrerHost: 'facebook.com' },
      }).success,
    ).toBe(true);
    expect(AssessmentRequest.safeParse({ ...base, source: { utmSource: 'fb', email: 'a@b.com' } }).success).toBe(false);
  });
});
