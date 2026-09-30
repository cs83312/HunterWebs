// T032 [US2] Consultant matching — research.md R6, FR-010..013, FR-012 (determinism)
//
// Scores below follow the seeded matching_config:
//   specialty exact 50 | same top-level specialty 25 | region 25 | career level 15 | min_score 40 | max 3
import { describe, expect, it } from 'vitest';
import { match, type ConsultantForMatch } from '../../matching/index';
import { testConsultants, testMatchingConfig, testRegionNames, testSpecialtyTree } from '../fixtures/consultants';

const run = (input: Parameters<typeof match>[0], consultants: ConsultantForMatch[] = testConsultants) =>
  match(input, consultants, testMatchingConfig, testSpecialtyTree, testRegionNames);

const slugs = (r: ReturnType<typeof run>) => r.recommendations.map((x) => x.slug);

describe('match', () => {
  it('semi.advanced-process / HSZ / senior → amy (90) then david (40)', () => {
    const r = run({ specialties: ['semi.advanced-process'], region: 'HSZ', years: 10, level: 'senior' });
    expect(r.fallback).toBe(false);
    expect(r.recommendations).toEqual([
      { slug: 'amy-lin', score: 90, rank: 1, reasons: ['專精半導體・先進製程', '服務新竹'] },
      { slug: 'david-huang', score: 40, rank: 2, reasons: ['專精半導體'] },
    ]);
  });

  it('exact specialty scores higher than a same-parent specialty', () => {
    const r = run({ specialties: ['semi.packaging'], region: 'TXG', years: 10, level: 'senior' });
    const david = r.recommendations.find((x) => x.slug === 'david-huang')!;
    const amy = r.recommendations.find((x) => x.slug === 'amy-lin')!;
    expect(david.score).toBe(65); // 50 + 15
    expect(amy.score).toBe(40); // 25 + 15
    expect(slugs(r)).toEqual(['david-huang', 'amy-lin']);
  });

  it('region match adds its weight', () => {
    const withRegion = run({ specialties: ['semi'], region: 'KHH', years: 10, level: 'senior' });
    const without = run({ specialties: ['semi'], region: 'TXG', years: 10, level: 'senior' });
    const score = (r: ReturnType<typeof run>) => r.recommendations.find((x) => x.slug === 'david-huang')!.score;
    expect(score(withRegion) - score(without)).toBe(25);
  });

  it('never recommends paused consultants', () => {
    const list = testConsultants.map((c) => (c.slug === 'amy-lin' ? { ...c, status: 'paused' as const } : c));
    const r = run({ specialties: ['semi.advanced-process'], region: 'HSZ', years: 10, level: 'senior' }, list);
    expect(slugs(r)).not.toContain('amy-lin');
  });

  it('returns at most max_recommendations (3), ties broken by region match then slug', () => {
    // amy 50 | ben 40 (region) | eva 40 (region) | david 40 (no region) | cathy 25
    const r = run({ specialties: ['semi'], region: 'TPE', years: 5, level: 'mid' });
    expect(slugs(r)).toEqual(['amy-lin', 'ben-chen', 'eva-lee']);
    expect(r.recommendations.map((x) => x.rank)).toEqual([1, 2, 3]);
  });

  it('equal score and equal region → slug alphabetical', () => {
    // amy 25+15=40, david 25+15=40, neither serves TXG
    const r = run({ specialties: ['semi'], region: 'TXG', years: 10, level: 'senior' });
    expect(slugs(r)).toEqual(['amy-lin', 'david-huang']);
  });

  it('equal score → the region-matching consultant ranks first even with a later slug', () => {
    const base = testConsultants[0];
    const list: ConsultantForMatch[] = [
      { ...base, slug: 'aaa-exact', specialties: ['semi.advanced-process'], regions: ['KHH'], careerLevels: ['junior'] }, // 50
      { ...base, slug: 'zzz-region', specialties: ['semi.packaging'], regions: ['HSZ'], careerLevels: ['junior'] }, // 25+25
    ];
    const r = run({ specialties: ['semi.advanced-process'], region: 'HSZ', years: 10, level: 'senior' }, list);
    expect(r.recommendations.map((x) => [x.slug, x.score])).toEqual([
      ['zzz-region', 50],
      ['aaa-exact', 50],
    ]);
  });

  it('everyone below min_score → fallback=true and no recommendations (FR-013)', () => {
    const r = run({ specialties: ['finance'], region: 'KHH', years: 20, level: 'executive' });
    expect(r).toEqual({ recommendations: [], fallback: true });
  });

  it('is deterministic: 100 runs and shuffled input give identical output (FR-012)', () => {
    const input = { specialties: ['semi'], region: 'TPE', years: 5, level: 'mid' as const };
    const first = run(input);
    for (let i = 0; i < 100; i++) expect(run(input)).toEqual(first);

    const shuffled = [...testConsultants].sort(() => Math.random() - 0.5);
    expect(run(input, shuffled)).toEqual(first);
    expect(run(input, [...testConsultants].reverse())).toEqual(first);
  });

  it('does not mutate its inputs', () => {
    const list = structuredClone(testConsultants);
    const input = { specialties: ['semi'], region: 'TPE', years: 5, level: 'mid' as const };
    run(input, list);
    expect(list).toEqual(testConsultants);
  });
});
