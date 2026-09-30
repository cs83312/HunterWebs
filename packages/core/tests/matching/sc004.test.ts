// T034 [US2] SC-004: ≥ 18 of 20 scenarios recommend the owner-judged best consultant.
import { describe, expect, it } from 'vitest';
import { match } from '../../matching/index';
import { testConsultants, testMatchingConfig, testRegionNames, testSpecialtyTree } from '../fixtures/consultants';
import fixture from '../fixtures/sc004-scenarios.json';

type Scenario = (typeof fixture.scenarios)[number];

function passes(s: Scenario): boolean {
  const r = match(s.input as never, testConsultants, testMatchingConfig, testSpecialtyTree, testRegionNames);
  return s.expectedBest === 'company' ? r.fallback : r.recommendations.some((x) => x.slug === s.expectedBest);
}

describe('SC-004 scenarios', () => {
  it('fixture has exactly 20 scenarios', () => {
    expect(fixture.scenarios).toHaveLength(20);
  });

  // Per-scenario report for the owner to review; individual misses are allowed (2 of 20).
  it.each(fixture.scenarios.map((s) => [s.id, s] as const))('%s', (_id, s) => {
    if (!passes(s)) console.warn(`SC-004 miss ${s.id}: expected ${s.expectedBest}`, s.input);
  });

  it('at least 18 of 20 pass', () => {
    const passed = fixture.scenarios.filter(passes).length;
    expect(passed).toBeGreaterThanOrEqual(18);
  });
});
