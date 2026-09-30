// Daily aggregation into analytics.daily_metrics — US6, FR-023. The SQL function analytics.aggregate_day
// replaces the day's rows, so re-running a day never doubles the numbers.
import type { SupabaseClient } from '@supabase/supabase-js';

/** `day` is an Asia/Taipei business day, YYYY-MM-DD. Returns the number of metric rows written. */
export async function aggregateDay(db: SupabaseClient, day: string): Promise<number> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`aggregateDay: invalid day ${day}`);
  const { data, error } = await db.schema('analytics').rpc('aggregate_day', { p_day: day });
  if (error) throw new Error(`aggregate_day ${day}: ${error.message}`);
  return Number(data ?? 0);
}

/** Yesterday in Asia/Taipei — what the 03:00 nightly run aggregates. */
export function taipeiYesterday(now: Date): string {
  const taipei = new Date(now.getTime() + 8 * 3600_000);
  taipei.setUTCDate(taipei.getUTCDate() - 1);
  return taipei.toISOString().slice(0, 10);
}
