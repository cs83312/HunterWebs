// T062 [US6] Daily aggregation into analytics.daily_metrics — US6 Independent Test, US6-2
import { beforeEach, describe, expect, it } from 'vitest';
import { aggregateDay } from '../src/aggregate';
import { resetDynamicTables, serviceClient } from '../../../apps/web/tests/support/db';
import { simulateTraffic } from '../../../apps/web/tests/support/simulate-traffic';

const db = serviceClient();
const DAY = '2026-10-05';

async function metrics(dimKey = 'all') {
  const { data, error } = await db
    .schema('analytics')
    .from('daily_metrics')
    .select('metric, dim_value, value')
    .eq('day', DAY)
    .eq('dim_key', dimKey);
  if (error) throw error;
  return data;
}

const value = (rows: Awaited<ReturnType<typeof metrics>>, metric: string, dimValue = 'all') =>
  rows.find((r) => r.metric === metric && r.dim_value === dimValue)?.value;

beforeEach(() => resetDynamicTables());

describe('aggregateDay', () => {
  it('100 visits / 20 starts / 10 completes / 5 bookings are counted exactly', async () => {
    await simulateTraffic({ visits: 100, assessmentStarts: 20, assessmentCompletes: 10, bookings: 5, day: DAY });
    await aggregateDay(db, DAY);
    const rows = await metrics();
    expect(value(rows, 'visits')).toBe(100);
    expect(value(rows, 'assessment_start')).toBe(20);
    expect(value(rows, 'assessment_complete')).toBe(10);
    expect(value(rows, 'booking_click')).toBe(5);
  });

  it('writes campaign-level rows when events carry utm_campaign', async () => {
    await simulateTraffic({ visits: 30, assessmentStarts: 0, assessmentCompletes: 0, bookings: 7, day: DAY, campaign: 'semi-q4' });
    await simulateTraffic({ visits: 10, assessmentStarts: 0, assessmentCompletes: 0, bookings: 1, day: DAY });
    await aggregateDay(db, DAY);
    const rows = await metrics('campaign');
    expect(value(rows, 'booking_click', 'semi-q4')).toBe(7);
    expect(value(rows, 'visits', 'semi-q4')).toBe(30);
  });

  it('writes consultant-level booking rows', async () => {
    await simulateTraffic({ visits: 5, assessmentStarts: 0, assessmentCompletes: 0, bookings: 3, day: DAY });
    await aggregateDay(db, DAY);
    expect(value(await metrics('consultant'), 'booking_click', 'amy-lin')).toBe(3);
  });

  it('is idempotent: running twice does not double the numbers', async () => {
    await simulateTraffic({ visits: 12, assessmentStarts: 4, assessmentCompletes: 2, bookings: 1, day: DAY });
    await aggregateDay(db, DAY);
    await aggregateDay(db, DAY);
    const rows = await metrics();
    expect(value(rows, 'visits')).toBe(12);
    expect(value(rows, 'assessment_start')).toBe(4);
  });

  it('only counts events of the requested day', async () => {
    await simulateTraffic({ visits: 3, assessmentStarts: 0, assessmentCompletes: 0, bookings: 0, day: '2026-10-04' });
    await simulateTraffic({ visits: 8, assessmentStarts: 0, assessmentCompletes: 0, bookings: 0, day: DAY });
    await aggregateDay(db, DAY);
    expect(value(await metrics(), 'visits')).toBe(8);
  });
});
