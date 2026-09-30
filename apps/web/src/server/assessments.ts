// POST /api/assessments — contracts/http-api.md, FR-010..014. Matching runs here so visitors cannot steer
// which consultants see their contact details (research R6).
import type { SupabaseClient } from '@supabase/supabase-js';
import { levelFromYears, match, type MatchInput } from '@hunterwebs/core/matching/index';
import { buildReport } from '@hunterwebs/core/matching/report';
import { valueContainsPii } from '@hunterwebs/core/privacy/pii';
import { AssessmentRequest } from '@hunterwebs/core/schemas/assessment';
import { resolveBooking } from '../lib/booking';
import { loadCatalog, loadMatchingConfig, photoUrl } from '../lib/catalog';
import { apiError, clientIp, invalidRequest, json, rateLimited, readJson, storeUnavailable } from './http';
import type { RateLimiter } from './rate-limit';

export interface AssessmentsDeps {
  db: SupabaseClient;
  now: () => Date;
  rateLimiter: RateLimiter;
  /** Public Supabase URL for photo links; defaults to none. */
  supabaseUrl?: string;
}

interface QuestionRow {
  id: string;
  type: string;
  required: boolean;
  maps_to: string | null;
}

const FALLBACK_REASON = '目前沒有專長完全符合的顧問，建議先和公司顧問聊聊，找出最適合你的方向。';
const consentRequired = () =>
  apiError(422, {
    code: 'consent_required',
    message: '留下聯絡資料前需勾選同意條款；如果不想留資料，請清除聯絡資訊後再送出。',
  });

function isAnswered(v: unknown): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (Array.isArray(v)) return v.length > 0;
  return typeof v === 'number' && Number.isFinite(v);
}

class StoreError extends Error {}

/** Throws StoreError so every database failure maps to 503 store_unavailable. */
function ok<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new StoreError(res.error.message);
  return res.data as T;
}

export function createAssessmentsHandler({ db, now, rateLimiter, supabaseUrl = '' }: AssessmentsDeps) {
  return async (req: Request): Promise<Response> => {
    if (!(await rateLimiter.check(clientIp(req)))) return rateLimited();

    const raw = await readJson(req);
    if (!raw || typeof raw !== 'object') return invalidRequest();
    const rawContact = (raw as { contact?: Record<string, unknown> | null }).contact;
    if (rawContact && typeof rawContact === 'object' && !rawContact.consentVersion) return consentRequired();

    const parsed = AssessmentRequest.safeParse(raw);
    if (!parsed.success) {
      const contactIssues = parsed.error.issues.filter((i) => i.path[0] === 'contact');
      if (contactIssues.length > 0) {
        return apiError(422, {
          code: 'invalid_contact',
          message: contactIssues[0].message,
          fields: Object.fromEntries(contactIssues.map((i) => [String(i.path[1] ?? 'contact'), i.message])),
        });
      }
      return invalidRequest();
    }
    const body = parsed.data;

    try {
      const set = ok(
        await db.from('question_sets').select('id, kind, version, status').eq('id', body.setId).maybeSingle(),
      ) as { id: string; kind: string; version: number; status: string } | null;
      if (!set || set.kind !== 'assessment') return invalidRequest('找不到這份問卷，請重新整理頁面。');
      if (set.status !== 'published') {
        return apiError(409, { code: 'set_retired', message: '問卷已經更新，請重新整理頁面，仍然適用的答案會保留。' });
      }

      if (valueContainsPii(body.answers)) {
        return apiError(422, {
          code: 'pii_in_answers',
          message: '答案中似乎有 Email 或電話，請把聯絡方式填在下方的聯絡資訊欄位。',
        });
      }

      const questions = ok(
        await db.from('questions').select('id, type, required, maps_to').eq('set_id', set.id).order('order'),
      ) as QuestionRow[];
      const missing = questions.filter((q) => q.required && !isAnswered(body.answers[q.id]));
      if (missing.length > 0) {
        return apiError(422, {
          code: 'missing_required',
          message: `還有 ${missing.length} 題必填題沒有回答。`,
          fields: Object.fromEntries(missing.map((q) => [q.id, '此題必填'])),
        });
      }

      const catalog = await loadCatalog(db).catch((e) => {
        throw new StoreError(String(e));
      });
      if (body.contact && body.contact.consentVersion !== catalog.settings.consentVersion) return consentRequired();

      // Only answers to questions of this set are kept; unknown keys are dropped.
      const known = new Set(questions.map((q) => q.id));
      const answers = Object.fromEntries(Object.entries(body.answers).filter(([k]) => known.has(k)));
      const byMap = (key: string) => {
        const q = questions.find((x) => x.maps_to === key);
        return q ? answers[q.id] : undefined;
      };
      const specialtyAnswer = byMap('specialty');
      const years = Number(byMap('years') ?? 0);
      const input: MatchInput = {
        specialties: (Array.isArray(specialtyAnswer) ? specialtyAnswer : [specialtyAnswer]).filter(
          (s): s is string => typeof s === 'string',
        ),
        region: String(byMap('region') ?? ''),
        years,
        level: levelFromYears(years),
        direction: typeof byMap('direction') === 'string' ? (byMap('direction') as string) : undefined,
      };

      const config = await loadMatchingConfig(db).catch((e) => {
        throw new StoreError(String(e));
      });
      const result = match(input, catalog.consultants, config, catalog.tree, catalog.regionNames);
      const report = buildReport(input, result.recommendations);

      const createdAt = now().toISOString();
      const assessment = ok(
        await db
          .from('assessments')
          .insert({
            set_id: set.id,
            answers,
            report,
            fallback_to_company: result.fallback,
            source: body.source ?? null,
            created_at: createdAt,
          })
          .select('id')
          .single(),
      ) as { id: string };

      const bySlug = new Map(catalog.consultants.map((c) => [c.slug, c]));
      if (result.recommendations.length > 0) {
        ok(
          await db.from('assessment_recommendations').insert(
            result.recommendations.map((r) => ({
              assessment_id: assessment.id,
              consultant_id: bySlug.get(r.slug)!.id,
              rank: r.rank,
              score: r.score,
              reasons: r.reasons,
            })),
          ),
        );
      }

      if (body.contact) {
        ok(
          await db.schema('private').from('contacts').insert({
            assessment_id: assessment.id,
            name: body.contact.name,
            email: body.contact.email,
            phone: body.contact.phone,
            line_id: body.contact.lineId,
            consent_version: body.contact.consentVersion,
            consented_at: createdAt,
            last_interaction_at: createdAt,
          }),
        );
      }

      const company = { lineUrl: catalog.settings.companyLineUrl, lineId: catalog.settings.companyLineId };
      return json(
        {
          assessmentId: assessment.id,
          report,
          recommendations: result.recommendations.map((r) => {
            const c = bySlug.get(r.slug)!;
            const booking = resolveBooking(c, company);
            return {
              slug: c.slug,
              name: c.name,
              photoUrl: photoUrl(supabaseUrl, c.photoPath),
              reasons: r.reasons,
              booking: { lineUrl: booking.href, lineId: booking.lineId },
            };
          }),
          fallback: result.fallback
            ? { reason: FALLBACK_REASON, booking: { lineUrl: company.lineUrl, lineId: company.lineId } }
            : null,
        },
        201,
      );
    } catch {
      return storeUnavailable();
    }
  };
}
