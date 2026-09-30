// Nightly job (03:00 Asia/Taipei) — contracts/http-api.md 排程: aggregate yesterday, purge old events,
// keep the project alive, record usage. Expired contacts are purged by pg_cron in the database.
import type { SupabaseClient } from '@supabase/supabase-js';
import { aggregateDay, taipeiYesterday } from './aggregate';
import { checkUsage, keepAlive, purgeOldEvents } from './housekeeping';

export async function runNightly(db: SupabaseClient, now = new Date()) {
  const day = taipeiYesterday(now);
  const steps: Record<string, string> = {};
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      steps[name] = 'ok';
    } catch (e) {
      steps[name] = e instanceof Error ? e.message : String(e);
    }
  };
  await step('keepAlive', () => keepAlive(db));
  await step('aggregate', () => aggregateDay(db, day));
  await step('purgeOldEvents', () => purgeOldEvents(db, now));
  await step('checkUsage', () => checkUsage(db));
  return { day, steps, ok: Object.values(steps).every((s) => s === 'ok') };
}
