// T035 [US2] PII detection in free-text answers — http-api.md 422 pii_in_answers, constitution II
import { describe, expect, it } from 'vitest';
import { containsPii } from '../../privacy/pii';

describe('containsPii', () => {
  it.each([
    ['email', '請寄到 amy.lin+job@example.com.tw'],
    ['mobile with dashes', '聯絡我 0912-345-678'],
    ['mobile plain', '0912345678'],
    ['mobile +886', '+886 912 345 678'],
    ['landline', '(02)2345-6789'],
  ])('detects %s', (_label, text) => {
    expect(containsPii(text)).toBe(true);
  });

  it.each([
    ['years', '10 年'],
    ['date', '2026-10-01'],
    ['money', '3.5 億'],
    ['short numbers', '帶過 12 人團隊，良率提升 3%'],
    ['empty', ''],
  ])('does not flag %s', (_label, text) => {
    expect(containsPii(text)).toBe(false);
  });
});
