// T018 [US1] Consultant sheet row validation — contracts/consultant-sheet.md, data-model.md §1
import { describe, expect, it } from 'vitest';
import { parseConsultantRow } from '../../schemas/consultant-row';
import { testLists } from '../fixtures/consultants';

const validRow = (): Record<string, string> => ({
  slug: 'amy-lin',
  name: '林雅婷',
  photo: '',
  specialties: 'semi.advanced-process',
  regions: 'HSZ, TPE',
  career_levels: 'senior, executive',
  service_hours: '週一至週五 10:00–19:00',
  bio: '專注半導體先進製程人才。',
  line_url: 'https://line.me/R/ti/p/@amy',
  line_id: '@amy',
  status: '上線',
  sort_order: '1',
  sync_status: '',
});

function expectError(row: Record<string, string>) {
  const result = parseConsultantRow(row, testLists);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('unreachable');
  return result.errors;
}

describe('parseConsultantRow', () => {
  it('accepts a valid row and normalises fields', () => {
    const result = parseConsultantRow(validRow(), testLists);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      slug: 'amy-lin',
      name: '林雅婷',
      specialties: ['semi.advanced-process'],
      regions: ['HSZ', 'TPE'],
      careerLevels: ['senior', 'executive'],
      lineUrl: 'https://line.me/R/ti/p/@amy',
      lineId: '@amy',
      status: 'active',
      sortOrder: 1,
    });
    expect(result.warnings).toEqual([]);
  });

  describe('slug must match ^[a-z0-9-]{3,40}$', () => {
    it.each(['ab', 'Amy-Lin', 'amy_lin', 'a'.repeat(41), '林雅婷'])('rejects %s', (slug) => {
      expect(expectError({ ...validRow(), slug }).length).toBeGreaterThan(0);
    });
    it.each(['abc', 'amy-lin-2', 'a'.repeat(40)])('accepts %s', (slug) => {
      expect(parseConsultantRow({ ...validRow(), slug }, testLists).ok).toBe(true);
    });
  });

  it('name must be 1–20 字', () => {
    expectError({ ...validRow(), name: '' });
    expectError({ ...validRow(), name: '字'.repeat(21) });
    expect(parseConsultantRow({ ...validRow(), name: '字'.repeat(20) }, testLists).ok).toBe(true);
  });

  it('bio must be ≤ 300 字', () => {
    expectError({ ...validRow(), bio: '字'.repeat(301) });
    expect(parseConsultantRow({ ...validRow(), bio: '字'.repeat(300) }, testLists).ok).toBe(true);
  });

  it('service_hours must be ≤ 60 字', () => {
    expectError({ ...validRow(), service_hours: '字'.repeat(61) });
    expect(parseConsultantRow({ ...validRow(), service_hours: '字'.repeat(60) }, testLists).ok).toBe(true);
  });

  it('splits specialties/regions on 、 or ,', () => {
    const result = parseConsultantRow(
      { ...validRow(), specialties: 'semi.advanced-process、semi', regions: 'HSZ,TPE' },
      testLists,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.specialties).toEqual(['semi.advanced-process', 'semi']);
    expect(result.value.regions).toEqual(['HSZ', 'TPE']);
  });

  it('rejects specialty codes not in the list', () => {
    const errors = expectError({ ...validRow(), specialties: 'semi.unknown' });
    expect(errors.join('\n')).toContain('semi.unknown');
  });

  it('reports an unknown region with the exact Chinese message', () => {
    const errors = expectError({ ...validRow(), regions: 'HSZ, 高熊' });
    expect(errors).toContain('regions：「高熊」不在清單中');
  });

  it('career_levels only allows junior / mid / senior / executive', () => {
    expectError({ ...validRow(), career_levels: 'senior, cto' });
    expectError({ ...validRow(), career_levels: '' });
  });

  it.each([
    ['上線', 'active'],
    ['暫停', 'paused'],
  ])('status %s → %s', (raw, expected) => {
    const result = parseConsultantRow({ ...validRow(), status: raw }, testLists);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe(expected);
  });

  it.each(['active', '離職', ''])('status %s is an error', (status) => {
    expectError({ ...validRow(), status });
  });

  it('line_id must start with @ when present', () => {
    expectError({ ...validRow(), line_id: 'amy' });
    const result = parseConsultantRow({ ...validRow(), line_id: '' }, testLists);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.lineId).toBeNull();
  });

  describe('line_url not matching ^https://(line\\.me|lin\\.ee)/', () => {
    it.each(['http://example.com/amy', 'https://example.com/@amy', 'http://line.me/R/ti/p/@amy'])(
      'is NOT an error: %s → lineUrl null + warning',
      (line_url) => {
        const result = parseConsultantRow({ ...validRow(), line_url }, testLists);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.lineUrl).toBeNull();
        expect(result.warnings.length).toBe(1);
      },
    );

    it.each(['https://line.me/R/ti/p/@amy', 'https://lin.ee/cathy01'])('accepts %s', (line_url) => {
      const result = parseConsultantRow({ ...validRow(), line_url }, testLists);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.lineUrl).toBe(line_url);
    });

    it('blank line_url → null without warning', () => {
      const result = parseConsultantRow({ ...validRow(), line_url: '' }, testLists);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.lineUrl).toBeNull();
      expect(result.warnings).toEqual([]);
    });
  });

  it('writes every error in Traditional Chinese', () => {
    const errors = expectError({ ...validRow(), slug: 'A', name: '', status: 'x' });
    for (const message of errors) expect(message).toMatch(/[一-鿿]/);
  });
});
