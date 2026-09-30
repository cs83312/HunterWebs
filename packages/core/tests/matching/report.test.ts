// T037 [US2] Basic assessment report — FR-010
import { describe, expect, it } from 'vitest';
import { match } from '../../matching/index';
import { buildReport } from '../../matching/report';
import { testConsultants, testMatchingConfig, testRegionNames, testSpecialtyTree } from '../fixtures/consultants';

const input = { specialties: ['semi.advanced-process'], region: 'HSZ', years: 10, level: 'senior' as const };
const recs = match(input, testConsultants, testMatchingConfig, testSpecialtyTree, testRegionNames).recommendations;

describe('buildReport', () => {
  it('returns a non-empty positioning and 1–5 directions', () => {
    const report = buildReport(input, recs);
    expect(report.positioning.trim().length).toBeGreaterThan(0);
    expect(report.directions.length).toBeGreaterThanOrEqual(1);
    expect(report.directions.length).toBeLessThanOrEqual(5);
    for (const d of report.directions) expect(d.trim().length).toBeGreaterThan(0);
  });

  it('is deterministic', () => {
    expect(buildReport(input, recs)).toEqual(buildReport(input, recs));
  });

  it('still produces a report when there are no recommendations (fallback)', () => {
    const report = buildReport({ specialties: ['finance'], region: 'KHH', years: 20, level: 'executive' }, []);
    expect(report.positioning.trim().length).toBeGreaterThan(0);
    expect(report.directions.length).toBeGreaterThanOrEqual(1);
  });
});
