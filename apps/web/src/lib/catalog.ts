// Reads consultants and lists from Supabase in the shapes used by matching, filtering and pages.
// Works with the anon key (build: active consultants only) or the server key (API).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ConsultantForMatch, MatchingConfig, SpecialtyTree } from '@hunterwebs/core/matching/index';
import type { CareerLevel } from '@hunterwebs/core/schemas/consultant-row';

export interface ConsultantRecord extends ConsultantForMatch {
  id: string;
  photoPath: string | null;
  bio: string;
  serviceHours: string;
}

export interface SiteSettings {
  companyLineUrl: string;
  companyLineId: string;
  consentVersion: string;
  consentText: string;
}

export interface Catalog {
  consultants: ConsultantRecord[];
  tree: SpecialtyTree;
  specialties: { code: string; name: string; parent: string | null }[];
  regions: { code: string; name: string }[];
  regionNames: Record<string, string>;
  settings: SiteSettings;
}

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error || res.data === null) throw new Error(`load ${what}: ${res.error?.message ?? 'no data'}`);
  return res.data;
}

interface ConsultantRow {
  id: string;
  slug: string;
  name: string;
  photo_path: string | null;
  bio: string;
  service_hours: string;
  line_url: string | null;
  line_id: string | null;
  career_levels: string[];
  status: 'active' | 'paused';
  sort_order: number;
  consultant_specialties: { specialty_id: string }[];
  consultant_regions: { region_code: string }[];
}

export async function loadCatalog(db: SupabaseClient): Promise<Catalog> {
  const [consultantsRes, specialtiesRes, regionsRes, settingsRes] = await Promise.all([
    db
      .from('consultants')
      .select(
        'id, slug, name, photo_path, bio, service_hours, line_url, line_id, career_levels, status, sort_order, ' +
          'consultant_specialties(specialty_id), consultant_regions(region_code)',
      )
      .order('sort_order'),
    db.from('specialties').select('id, code, name, parent_id'),
    db.from('regions').select('code, name').order('code'),
    db.from('site_settings').select('company_line_url, company_line_id, consent_version, consent_text').eq('id', 1).single(),
  ]);

  const specialtyRows = must(specialtiesRes, 'specialties') as { id: string; code: string; name: string; parent_id: string | null }[];
  const codeById = new Map(specialtyRows.map((s) => [s.id, s.code]));
  const specialties = specialtyRows
    .map((s) => ({ code: s.code, name: s.name, parent: s.parent_id ? (codeById.get(s.parent_id) ?? null) : null }))
    .sort((a, b) => (a.code < b.code ? -1 : 1));
  const tree: SpecialtyTree = Object.fromEntries(specialties.map((s) => [s.code, { name: s.name, parent: s.parent }]));

  const regions = must(regionsRes, 'regions') as { code: string; name: string }[];
  const settings = must(settingsRes, 'site_settings') as {
    company_line_url: string;
    company_line_id: string | null;
    consent_version: string;
    consent_text: string;
  };

  const consultants = (must(consultantsRes, 'consultants') as unknown as ConsultantRow[]).map(
    (c): ConsultantRecord => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      photoPath: c.photo_path,
      bio: c.bio,
      serviceHours: c.service_hours,
      lineUrl: c.line_url,
      lineId: c.line_id,
      careerLevels: c.career_levels as CareerLevel[],
      status: c.status,
      sortOrder: c.sort_order,
      specialties: c.consultant_specialties.map((s) => codeById.get(s.specialty_id)).filter((x): x is string => !!x).sort(),
      regions: c.consultant_regions.map((r) => r.region_code).sort(),
    }),
  );

  return {
    consultants,
    tree,
    specialties,
    regions,
    regionNames: Object.fromEntries(regions.map((r) => [r.code, r.name])),
    settings: {
      companyLineUrl: settings.company_line_url,
      companyLineId: settings.company_line_id ?? '',
      consentVersion: settings.consent_version,
      consentText: settings.consent_text,
    },
  };
}

/** Server-only: matching weights (the table is closed to visitors and consultants). */
export async function loadMatchingConfig(db: SupabaseClient): Promise<MatchingConfig> {
  const row = must(await db.from('matching_config').select('*').eq('id', 1).single(), 'matching_config') as Record<
    string,
    number
  >;
  return {
    wSpecialtyExact: Number(row.w_specialty_exact),
    wSpecialtyParent: Number(row.w_specialty_parent),
    wRegion: Number(row.w_region),
    wLevel: Number(row.w_level),
    wDirection: Number(row.w_direction),
    wCompetency: Number(row.w_competency),
    minScore: Number(row.min_score),
    maxRecommendations: Number(row.max_recommendations),
  };
}

export const PHOTO_BUCKET = 'consultant-photos';

export function photoUrl(supabaseUrl: string, photoPath: string | null): string | null {
  return photoPath ? `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${PHOTO_BUCKET}/${photoPath}` : null;
}
