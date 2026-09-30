// T071 [US7] Only confirmed competency data is used — FR-029
import { describe, expect, it } from 'vitest';
import { usableProfiles, type CompetencyProfile } from '../../competency/index';

const profile = (id: string, status: CompetencyProfile['status']): CompetencyProfile => ({
  id,
  jobTitle: `職缺 ${id}`,
  twCode: '2152',
  onetSoc: '17-2072.00',
  specialtyCode: 'semi.advanced-process',
  status,
  items: [],
});

describe('usableProfiles', () => {
  it('keeps only confirmed profiles', () => {
    const result = usableProfiles([profile('a', 'confirmed'), profile('b', 'draft'), profile('c', 'confirmed')]);
    expect(result.map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('returns an empty list when nothing is confirmed', () => {
    expect(usableProfiles([profile('a', 'draft')])).toEqual([]);
  });

  it('drops profile items that came from an unconfirmed suggestion', () => {
    const p = profile('a', 'confirmed');
    p.items = [
      { kind: 'skill', name: '電子元件與製程知識', weight: 0.3, source: 'tw', sourceRef: '2152', suggestionStatus: null },
      { kind: 'skill', name: 'SPC', weight: 0.1, source: 'onet', sourceRef: 'sugg-1', suggestionStatus: 'pending' },
    ];
    expect(usableProfiles([p])[0].items.map((i) => i.name)).toEqual(['電子元件與製程知識']);
  });
});
