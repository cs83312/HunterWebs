// Nightly housekeeping — research.md R1 (keep-alive, 500 MB usage warning), R7 (13-month event retention).
import type { SupabaseClient } from '@supabase/supabase-js';

export const EVENT_RETENTION_MONTHS = 13;
export const FREE_PLAN_BYTES = 500 * 1024 * 1024;
export const USAGE_WARN_RATIO = 0.7;

export function retentionCutoff(now: Date, months = EVENT_RETENTION_MONTHS): Date {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  return cutoff;
}

/** Deletes raw events older than 13 months; daily_metrics keep the aggregates. */
export async function purgeOldEvents(db: SupabaseClient, now: Date): Promise<void> {
  const { error } = await db.schema('analytics').from('events').delete().lt('ts', retentionCutoff(now).toISOString());
  if (error) throw new Error(`purgeOldEvents: ${error.message}`);
}

/** Records database size in site_settings.usage; warn=true at ≥ 70% of the limit (owner decides on upgrades). */
export async function checkUsage(db: SupabaseClient, limitBytes = FREE_PLAN_BYTES): Promise<{ bytes: number; warn: boolean }> {
  const { data, error } = await db.rpc('database_size_bytes');
  if (error) throw new Error(`checkUsage: ${error.message}`);
  const bytes = Number(data);
  const usage = { bytes, warn: bytes >= limitBytes * USAGE_WARN_RATIO, limit: limitBytes, checkedAt: new Date().toISOString() };
  const { error: upErr } = await db.from('site_settings').update({ usage }).eq('id', 1);
  if (upErr) throw new Error(`checkUsage update: ${upErr.message}`);
  return { bytes, warn: usage.warn };
}

/** One light query so the free Supabase project never idles into a pause. */
export async function keepAlive(db: SupabaseClient): Promise<void> {
  const { error } = await db.from('regions').select('code').limit(1);
  if (error) throw new Error(`keepAlive: ${error.message}`);
}
