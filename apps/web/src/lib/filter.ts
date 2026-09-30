// Directory filter — FR-003. AND across dimensions, OR within one; a parent specialty includes its children.
import type { SpecialtyTree } from '@hunterwebs/core/matching/index';

export interface Filterable {
  slug: string;
  specialties: string[];
  regions: string[];
  status: 'active' | 'paused';
  sortOrder: number;
}

export interface FilterState {
  regions: string[];
  specialties: string[];
}

function matchesSpecialty(code: string, wanted: string[], tree: SpecialtyTree): boolean {
  const parent = tree[code]?.parent ?? null;
  return wanted.some((w) => w === code || w === parent);
}

export function filterConsultants<T extends Filterable>(list: T[], f: FilterState, tree: SpecialtyTree): T[] {
  return list
    .filter((c) => c.status === 'active')
    .filter((c) => f.regions.length === 0 || c.regions.some((r) => f.regions.includes(r)))
    .filter((c) => f.specialties.length === 0 || c.specialties.some((s) => matchesSpecialty(s, f.specialties, tree)))
    .sort((a, b) => a.sortOrder - b.sortOrder || (a.slug < b.slug ? -1 : 1));
}
