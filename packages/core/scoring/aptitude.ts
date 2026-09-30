// Aptitude scoring — FR-015, research.md R8. Likert 1–5 per question, mapped to a trait dimension;
// each dimension is the mean normalised to 0–100. Pure and deterministic.

export interface AptitudeQuestion {
  id: string;
  dimension: string;
  reverse: boolean;
}

export interface AptitudeSet {
  questions: AptitudeQuestion[];
  dimensions: { code: string; name: string }[];
  jobMapping: { dimensions: string[]; jobs: string[] }[];
}

export type Likert = 1 | 2 | 3 | 4 | 5;

export interface AptitudeResult {
  scores: Record<string, number>;
  suggestedJobs: string[];
}

export class MissingAnswersError extends Error {
  constructor(public readonly questionIds: string[]) {
    super(`missing answers: ${questionIds.join(', ')}`);
    this.name = 'MissingAnswersError';
  }
}

const MAX_JOBS = 6;

export function scoreAptitude(answers: Record<string, Likert | number>, set: AptitudeSet): AptitudeResult {
  const missing = set.questions
    .filter((q) => {
      const v = answers[q.id];
      return !(Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5);
    })
    .map((q) => q.id);
  if (missing.length > 0) throw new MissingAnswersError(missing);

  const sums = new Map<string, { total: number; n: number }>();
  for (const q of set.questions) {
    const raw = answers[q.id] as number;
    const v = q.reverse ? 6 - raw : raw;
    const acc = sums.get(q.dimension) ?? { total: 0, n: 0 };
    acc.total += v;
    acc.n += 1;
    sums.set(q.dimension, acc);
  }

  const scores: Record<string, number> = {};
  for (const { code } of set.dimensions) {
    const acc = sums.get(code);
    scores[code] = acc ? Math.round(((acc.total / acc.n - 1) / 4) * 100) : 0;
  }

  // Rules ranked by the mean score of their dimensions; ties keep the configured order.
  const ranked = set.jobMapping
    .map((rule, index) => ({
      rule,
      index,
      score: rule.dimensions.reduce((s, d) => s + (scores[d] ?? 0), 0) / Math.max(rule.dimensions.length, 1),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const suggestedJobs: string[] = [];
  for (const { rule } of ranked) {
    for (const job of rule.jobs) {
      if (suggestedJobs.length < MAX_JOBS && !suggestedJobs.includes(job)) suggestedJobs.push(job);
    }
  }
  return { scores, suggestedJobs };
}
