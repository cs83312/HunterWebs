// Competency data usable by assessment and aptitude — FR-029: only human-confirmed data is referenced.

export interface ProfileItem {
  kind: 'skill' | 'trait' | 'indicator';
  name: string;
  weight: number;
  source: 'tw' | 'onet' | 'case';
  sourceRef: string | null;
  /** Status of the AI suggestion this item came from; null when it was entered by a person. */
  suggestionStatus: 'pending' | 'confirmed' | 'rejected' | null;
}

export interface CompetencyProfile {
  id: string;
  jobTitle: string;
  twCode: string | null;
  onetSoc: string | null;
  specialtyCode: string | null;
  status: 'draft' | 'confirmed';
  items: ProfileItem[];
}

export function usableProfiles(profiles: CompetencyProfile[]): CompetencyProfile[] {
  return profiles
    .filter((p) => p.status === 'confirmed')
    .map((p) => ({
      ...p,
      items: p.items.filter((i) => i.suggestionStatus === null || i.suggestionStatus === 'confirmed'),
    }));
}
