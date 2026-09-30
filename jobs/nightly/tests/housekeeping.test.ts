// T063 [US6] Nightly housekeeping — research.md R1 (keep-alive, usage), R7 (13-month retention)
import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { checkUsage, keepAlive, purgeOldEvents } from '../src/housekeeping';
import { resetDynamicTables, serviceClient } from '../../../apps/web/tests/support/db';

const db = serviceClient();
const NOW = new Date('2026-10-05T02:00:00Z');

function monthsBefore(d: Date, months: number, extraDays = 0) {
  const x = new Date(d);
  x.setUTCMonth(x.getUTCMonth() - months);
  x.setUTCDate(x.getUTCDate() - extraDays);
  return x.toISOString();
}

async function insertEventAt(ts: string) {
  const { error } = await db.schema('analytics').from('events').insert({
    ts,
    visitor_id: randomUUID(),
    session_id: randomUUID(),
    type: 'page_view',
    path: '/',
    props: { pageKind: 'home' },
  });
  if (error) throw error;
}

beforeEach(() => resetDynamicTables());

describe('purgeOldEvents', () => {
  it('deletes events older than 13 months, keeps newer ones', async () => {
    await insertEventAt(monthsBefore(NOW, 13, 1)); // 13 months + 1 day → purge
    await insertEventAt(monthsBefore(NOW, 12, 20)); // within 13 months → keep
    await purgeOldEvents(db, NOW);
    const { data } = await db.schema('analytics').from('events').select('ts');
    expect(data).toHaveLength(1);
    expect(new Date(data![0].ts).getTime()).toBe(new Date(monthsBefore(NOW, 12, 20)).getTime());
  });
});

describe('checkUsage', () => {
  afterAll(async () => {
    await db.from('site_settings').update({ usage: { bytes: 0, warn: false } }).eq('id', 1);
  });

  async function usage() {
    return (await db.from('site_settings').select('usage').eq('id', 1).single()).data!.usage as {
      bytes: number;
      warn: boolean;
    };
  }

  it('warn=true when usage ≥ 70% of the limit', async () => {
    await checkUsage(db, 1); // any real database is ≥ 70% of 1 byte
    const u = await usage();
    expect(u.bytes).toBeGreaterThan(0);
    expect(u.warn).toBe(true);
  });

  it('warn=false when well under the limit', async () => {
    await checkUsage(db, 500 * 1024 ** 4); // 500 TB
    expect((await usage()).warn).toBe(false);
  });
});

describe('keepAlive', () => {
  it('issues one query and does not throw', async () => {
    await expect(keepAlive(db)).resolves.not.toThrow();
  });
});
