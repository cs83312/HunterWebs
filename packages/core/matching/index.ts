// Consultant matching — research.md R6. Pure and deterministic (FR-012): no clock, no randomness,
// output independent of the input order of `consultants`.
import type { CareerLevel } from '../schemas/consultant-row';

export type Level = CareerLevel;

export interface ConsultantForMatch {
  slug: string;
  name: string;
  specialties: string[];
  regions: string[];
  careerLevels: Level[];
  lineUrl: string | null;
  lineId: string | null;
  status: 'active' | 'paused';
  sortOrder: number;
  /** Career directions the consultant supports (e.g. "manage"); optional until the owner supplies them. */
  directions?: string[];
}

/** code → { name, parent }. Specialties are at most two levels deep. */
export type SpecialtyTree = Record<string, { name: string; parent: string | null }>;

export interface MatchingConfig {
  wSpecialtyExact: number;
  wSpecialtyParent: number;
  wRegion: number;
  wLevel: number;
  wDirection: number;
  wCompetency: number;
  minScore: number;
  maxRecommendations: number;
}

export interface MatchInput {
  specialties: string[];
  region: string;
  years: number;
  level: Level;
  direction?: string;
}

export interface Recommendation {
  slug: string;
  score: number;
  rank: number;
  reasons: string[];
}

export interface MatchResult {
  recommendations: Recommendation[];
  fallback: boolean;
}

/** Level from years of experience: <3 junior, 3–7 mid, 8–14 senior, ≥15 executive (seed.sql). */
export function levelFromYears(years: number): Level {
  if (years < 3) return 'junior';
  if (years < 8) return 'mid';
  if (years < 15) return 'senior';
  return 'executive';
}

const rootOf = (code: string, tree: SpecialtyTree) => tree[code]?.parent ?? code;

/** "專精半導體・先進製程" for a child, "專精半導體" for a top-level code. */
function specialtyLabel(code: string, tree: SpecialtyTree): string {
  const node = tree[code];
  if (!node) return `專精${code}`;
  const parent = node.parent ? tree[node.parent] : null;
  return parent ? `專精${parent.name}・${node.name}` : `專精${node.name}`;
}

interface Scored {
  slug: string;
  score: number;
  regionMatch: boolean;
  reasons: string[];
}

function scoreOne(
  input: MatchInput,
  c: ConsultantForMatch,
  config: MatchingConfig,
  tree: SpecialtyTree,
  regionNames: Record<string, string>,
): Scored {
  let score = 0;
  const reasons: string[] = [];

  // Specialty: best pair wins. Exact code → exact weight; same top-level → parent weight.
  let exact: string | null = null;
  let parent: string | null = null;
  for (const want of [...input.specialties].sort()) {
    for (const has of [...c.specialties].sort()) {
      if (want === has) exact ??= has;
      else if (rootOf(want, tree) === rootOf(has, tree)) parent ??= rootOf(has, tree);
    }
  }
  if (exact) {
    score += config.wSpecialtyExact;
    reasons.push(specialtyLabel(exact, tree));
  } else if (parent) {
    score += config.wSpecialtyParent;
    reasons.push(specialtyLabel(parent, tree));
  }

  const regionMatch = c.regions.includes(input.region);
  if (regionMatch) {
    score += config.wRegion;
    reasons.push(`服務${regionNames[input.region] ?? input.region}`);
  }

  if (c.careerLevels.includes(input.level)) score += config.wLevel;

  if (input.direction && c.directions?.includes(input.direction)) score += config.wDirection;

  // Competency score joins here once the competency database is populated (weight 0 this phase).
  return { slug: c.slug, score, regionMatch, reasons };
}

export function match(
  input: MatchInput,
  consultants: ConsultantForMatch[],
  config: MatchingConfig,
  tree: SpecialtyTree,
  regionNames: Record<string, string>,
): MatchResult {
  const ranked = consultants
    .filter((c) => c.status === 'active')
    .map((c) => scoreOne(input, c, config, tree, regionNames))
    .filter((s) => s.score >= config.minScore)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.regionMatch) - Number(a.regionMatch) ||
        (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0),
    )
    .slice(0, config.maxRecommendations);

  return {
    recommendations: ranked.map((s, i) => ({ slug: s.slug, score: s.score, rank: i + 1, reasons: s.reasons })),
    fallback: ranked.length === 0,
  };
}
