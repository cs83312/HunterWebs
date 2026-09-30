// POST /api/events — contracts/http-api.md, contracts/events.md. Invalid events are dropped, not rejected.
import type { SupabaseClient } from '@supabase/supabase-js';
import { sanitizePath, validateEvent } from '@hunterwebs/core/schemas/events';
import { Source } from '@hunterwebs/core/schemas/assessment';
import { apiError, clientIp, invalidRequest, rateLimited, readJson, storeUnavailable } from './http';
import type { RateLimiter } from './rate-limit';

export const MAX_EVENTS = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HOST = /^[a-z0-9.-]{1,253}$/i;

export interface EventsDeps {
  db: SupabaseClient;
  now: () => Date;
  rateLimiter: RateLimiter;
}

const utm = (v: string | null | undefined) => (v ? v.slice(0, 100) : null);

export function createEventsHandler({ db, now, rateLimiter }: EventsDeps) {
  return async (req: Request): Promise<Response> => {
    if (!(await rateLimiter.check(clientIp(req)))) return rateLimited();

    const body = (await readJson(req)) as
      | { visitorId?: unknown; sessionId?: unknown; source?: unknown; events?: unknown }
      | undefined;
    if (!body || typeof body !== 'object' || !Array.isArray(body.events)) return invalidRequest();
    if (typeof body.visitorId !== 'string' || !UUID.test(body.visitorId)) return invalidRequest();
    if (typeof body.sessionId !== 'string' || !UUID.test(body.sessionId)) return invalidRequest();
    if (body.events.length > MAX_EVENTS) {
      return apiError(422, { code: 'too_many_events', message: `一次最多送出 ${MAX_EVENTS} 筆事件。` });
    }

    const parsedSource = Source.safeParse(body.source ?? {});
    const source = parsedSource.success ? parsedSource.data : {};
    const referrerHost = source.referrerHost && HOST.test(source.referrerHost) ? source.referrerHost : null;
    const receivedAt = now().getTime();

    const rows = body.events
      .filter((e) => validateEvent(e).ok)
      .map((e) => {
        const ev = e as { type: string; ts: string; path: string; props: Record<string, unknown> };
        // Clients can be offline for a while, but never in the future.
        const ts = Math.min(Date.parse(ev.ts), receivedAt);
        return {
          ts: new Date(ts).toISOString(),
          visitor_id: body.visitorId as string,
          session_id: body.sessionId as string,
          type: ev.type,
          path: sanitizePath(ev.path),
          props: ev.props,
          utm_source: utm(source.utmSource),
          utm_medium: utm(source.utmMedium),
          utm_campaign: utm(source.utmCampaign),
          referrer_host: referrerHost,
        };
      });

    if (rows.length > 0) {
      try {
        const { error } = await db.schema('analytics').from('events').insert(rows);
        if (error) return storeUnavailable();
      } catch {
        return storeUnavailable();
      }
    }
    return new Response(null, { status: 204 });
  };
}
