// T020 [US1] Directory filtering — FR-003, US1-1..3
import { describe, expect, it } from 'vitest';
import { filterConsultants } from '../../src/lib/filter';
import { testConsultants, testSpecialtyTree } from '../../../../packages/core/tests/fixtures/consultants';

const slugs = (list: { slug: string }[]) => list.map((c) => c.slug);

describe('filterConsultants', () => {
  it('no filters → every active consultant in sort_order', () => {
    expect(slugs(filterConsultants(testConsultants, { regions: [], specialties: [] }, testSpecialtyTree))).toEqual([
      'amy-lin',
      'ben-chen',
      'cathy-wu',
      'david-huang',
      'eva-lee',
    ]);
  });

  it('region KHH → only david-huang', () => {
    expect(slugs(filterConsultants(testConsultants, { regions: ['KHH'], specialties: [] }, testSpecialtyTree))).toEqual([
      'david-huang',
    ]);
  });

  it('parent specialty semi includes semi.advanced-process and semi.packaging', () => {
    expect(
      slugs(filterConsultants(testConsultants, { regions: [], specialties: ['semi'] }, testSpecialtyTree)),
    ).toEqual(['amy-lin', 'david-huang']);
  });

  it('dimensions combine with AND: KHH + semi → david-huang', () => {
    expect(
      slugs(filterConsultants(testConsultants, { regions: ['KHH'], specialties: ['semi'] }, testSpecialtyTree)),
    ).toEqual(['david-huang']);
  });

  it('dimensions combine with AND: KHH + finance → empty', () => {
    expect(
      filterConsultants(testConsultants, { regions: ['KHH'], specialties: ['finance'] }, testSpecialtyTree),
    ).toEqual([]);
  });

  it('values inside one dimension combine with OR: KHH or TXG', () => {
    expect(
      slugs(filterConsultants(testConsultants, { regions: ['KHH', 'TXG'], specialties: [] }, testSpecialtyTree)),
    ).toEqual(['cathy-wu', 'david-huang']);
  });

  it('HSZ + semi → only amy-lin', () => {
    expect(
      slugs(filterConsultants(testConsultants, { regions: ['HSZ'], specialties: ['semi'] }, testSpecialtyTree)),
    ).toEqual(['amy-lin']);
  });

  it('excludes paused consultants', () => {
    const list = testConsultants.map((c) => (c.slug === 'ben-chen' ? { ...c, status: 'paused' as const } : c));
    expect(slugs(filterConsultants(list, { regions: ['TPE'], specialties: [] }, testSpecialtyTree))).toEqual([
      'amy-lin',
      'cathy-wu',
      'eva-lee',
    ]);
  });

  it('orders by sortOrder regardless of input order', () => {
    const shuffled = [...testConsultants].reverse();
    expect(slugs(filterConsultants(shuffled, { regions: [], specialties: [] }, testSpecialtyTree))[0]).toBe('amy-lin');
  });
});
