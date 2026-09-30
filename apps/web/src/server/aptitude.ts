// POST /api/aptitude — contracts/http-api.md, FR-015, FR-017. Results are stored de-identified:
// no contact, no source, no visitor id, and a date instead of a timestamp (US4-3).
import type { SupabaseClient } from '@supabase/supabase-js';
import { AptitudeRequest } from '@hunterwebs/core/schemas/assessment';
import { MissingAnswersError, scoreAptitude, type AptitudeSet } from '@hunterwebs/core/scoring/aptitude';
import { apiError, clientIp, invalidRequest, json, rateLimited, readJson, storeUnavailable } from './http';
import type { RateLimiter } from './rate-limit';

export interface AptitudeDeps {
  db: SupabaseClient;
  now: () => Date;
  rateLimiter: RateLimiter;
}

const ALLOWED_KEYS = new Set(['setId', 'answers']);

export function createAptitudeHandler({ db, now, rateLimiter }: AptitudeDeps) {
  return async (req: Request): Promise<Response> => {
    if (!(await rateLimiter.check(clientIp(req)))) return rateLimited();

    const raw = await readJson(req);
    if (!raw || typeof raw !== 'object') return invalidRequest();
    const extra = Object.keys(raw).filter((k) => !ALLOWED_KEYS.has(k));
    if (extra.length > 0) {
      return apiError(422, {
        code: 'unexpected_field',
        message: '性向測驗不接受聯絡資料或來源資訊。',
        fields: Object.fromEntries(extra.map((k) => [k, '不接受這個欄位'])),
      });
    }

    const setId = (raw as { setId?: unknown }).setId;
    const rawAnswers = (raw as { answers?: unknown }).answers;
    if (typeof setId !== 'string' || !rawAnswers || typeof rawAnswers !== 'object') return invalidRequest();

    try {
      const { data: set, error } = await db
        .from('question_sets')
        .select('id, kind, status, dimensions, job_mapping')
        .eq('id', setId)
        .maybeSingle();
      if (error) return storeUnavailable();
      if (!set) return invalidRequest('找不到這份測驗，請重新整理頁面。');
      if (set.kind !== 'aptitude' || set.status !== 'published') {
        return apiError(409, { code: 'set_retired', message: '測驗已經更新，請重新整理頁面。' });
      }

      const { data: questions, error: qErr } = await db
        .from('questions')
        .select('id, maps_to, options')
        .eq('set_id', set.id)
        .order('order');
      if (qErr || !questions) return storeUnavailable();

      const aptitudeSet: AptitudeSet = {
        questions: questions.map((q) => ({
          id: q.id,
          dimension: q.maps_to ?? '',
          reverse: Boolean((q.options as { reverse?: boolean } | null)?.reverse),
        })),
        dimensions: set.dimensions ?? [],
        jobMapping: set.job_mapping ?? [],
      };

      // Keep only in-range answers to known questions; anything else counts as missing.
      const known = new Set(aptitudeSet.questions.map((q) => q.id));
      const answers = Object.fromEntries(
        Object.entries(rawAnswers as Record<string, unknown>).filter(
          ([k, v]) => known.has(k) && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5,
        ),
      ) as Record<string, number>;
      const parsed = AptitudeRequest.safeParse({ setId, answers });
      if (!parsed.success) return invalidRequest();

      let result;
      try {
        result = scoreAptitude(answers, aptitudeSet);
      } catch (e) {
        if (e instanceof MissingAnswersError) {
          return apiError(422, {
            code: 'missing_required',
            message: `還有 ${e.questionIds.length} 題沒有回答。`,
            fields: Object.fromEntries(e.questionIds.map((id) => [id, '此題必填'])),
          });
        }
        throw e;
      }

      const { error: insErr } = await db.from('aptitude_results').insert({
        set_id: set.id,
        scores: result.scores,
        suggested_jobs: result.suggestedJobs,
        created_at: now().toISOString().slice(0, 10),
      });
      if (insErr) return storeUnavailable();

      const { data: settings, error: sErr } = await db
        .from('site_settings')
        .select('company_line_url, company_line_id')
        .eq('id', 1)
        .single();
      if (sErr || !settings) return storeUnavailable();

      return json(
        {
          scores: result.scores,
          suggestedJobs: result.suggestedJobs,
          dimensions: aptitudeSet.dimensions,
          booking: { lineUrl: settings.company_line_url, lineId: settings.company_line_id ?? '' },
        },
        201,
      );
    } catch {
      return storeUnavailable();
    }
  };
}
