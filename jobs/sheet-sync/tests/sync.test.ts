// T025 [US1] Sheet → DB sync — contracts/consultant-sheet.md "同步規則", FR-035, FR-037
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { runSheetSync, type Row } from '../src/sync';
import { serviceClient } from '../../../apps/web/tests/support/db';
import { readFixtureCsv } from '../../fixtures/read-csv';

const readCsv = (name: string): Row[] => readFixtureCsv(name);

const db = serviceClient();

async function consultant(slug: string) {
  const { data, error } = await db.from('consultants').select('*').eq('slug', slug).single();
  if (error) throw error;
  return data;
}

function deps(rows: Row[] | (() => Promise<Row[]>)) {
  return {
    readSheet: typeof rows === 'function' ? rows : async () => rows,
    db,
    writeStatus: vi.fn(async (_rowIndex: number, _msg: string) => {}),
    fetchPhoto: vi.fn(async () => null),
    triggerBuild: vi.fn(async () => {}),
    now: () => new Date('2026-10-05T02:00:00Z'),
  };
}

// Start every test from the seed state: sync the valid sample once.
beforeEach(async () => {
  await runSheetSync(deps(readCsv('consultants.sample.csv')));
});

afterAll(async () => {
  await runSheetSync(deps(readCsv('consultants.sample.csv')));
});

describe('runSheetSync', () => {
  it('sample: all 5 consultants written and one rebuild triggered when something changed', async () => {
    const d = deps(readCsv('consultants.sample.csv').map((r) => (r.slug === 'amy-lin' ? { ...r, service_hours: '週一至週五 09:00–18:00' } : r)));
    const result = await runSheetSync(d);
    expect(result.skipped).toBe(false);
    expect(result.changed).toBe(1);
    expect(d.triggerBuild).toHaveBeenCalledTimes(1);
    expect((await consultant('amy-lin')).service_hours).toBe('週一至週五 09:00–18:00');
    const { count } = await db.from('consultants').select('*', { count: 'exact', head: true }).eq('status', 'active');
    expect(count).toBe(5);
  });

  it('unchanged data: changed=0 and NO rebuild', async () => {
    const d = deps(readCsv('consultants.sample.csv'));
    const result = await runSheetSync(d);
    expect(result.changed).toBe(0);
    expect(d.triggerBuild).not.toHaveBeenCalled();
  });

  it('invalid region: amy keeps her previous data, others still sync, status message written', async () => {
    const before = await consultant('amy-lin');
    const rows = readCsv('consultants.invalid-region.csv').map((r) =>
      r.slug === 'ben-chen' ? { ...r, service_hours: '週一至週五 08:00–17:00' } : r,
    );
    const d = deps(rows);
    const result = await runSheetSync(d);

    expect(result.failed).toBe(1);
    const after = await consultant('amy-lin');
    expect(after.synced_at).toEqual(before.synced_at);
    const { data: regions } = await db.from("consultant_regions").select("region_code").eq("consultant_id", after.id).order("region_code");
    expect(regions?.map((r) => r.region_code)).toEqual(["HSZ", "TPE"]);
    expect((await consultant('ben-chen')).service_hours).toBe('週一至週五 08:00–17:00');

    const amyIndex = rows.findIndex((r) => r.slug === 'amy-lin');
    expect(d.writeStatus).toHaveBeenCalledWith(amyIndex, '❌ regions：「高熊」不在清單中');
  });

  it('paused: ben becomes status=paused', async () => {
    await runSheetSync(deps(readCsv('consultants.paused.csv')));
    expect((await consultant('ben-chen')).status).toBe('paused');
  });

  it('missing row: eva is paused, NOT deleted', async () => {
    await runSheetSync(deps(readCsv('consultants.missing-row.csv')));
    const eva = await consultant('eva-lee');
    expect(eva).toBeTruthy();
    expect(eva.status).toBe('paused');
  });

  it('bad LINE URL: amy line_url=null and status message starts with ⚠️', async () => {
    const rows = readCsv('consultants.bad-line.csv');
    const d = deps(rows);
    await runSheetSync(d);
    expect((await consultant('amy-lin')).line_url).toBeNull();
    const amyIndex = rows.findIndex((r) => r.slug === 'amy-lin');
    const call = d.writeStatus.mock.calls.find(([i]) => i === amyIndex);
    expect(call?.[1]).toMatch(/^⚠️/);
  });

  it('sheet unreadable: skipped, no DB writes, no rebuild', async () => {
    const before = await db.from('consultants').select('slug, status, service_hours, line_url').order('slug');
    const d = deps(async () => {
      throw new Error('403 PERMISSION_DENIED');
    });
    const result = await runSheetSync(d);
    expect(result).toMatchObject({ skipped: true });
    expect(d.triggerBuild).not.toHaveBeenCalled();
    const after = await db.from('consultants').select('slug, status, service_hours, line_url').order('slug');
    expect(after.data).toEqual(before.data);
  });

  it('successful rows get a ✅ status message', async () => {
    const rows = readCsv('consultants.sample.csv');
    const d = deps(rows.map((r) => ({ ...r, bio: r.bio + '（更新）' })));
    await runSheetSync(d);
    for (const [, msg] of d.writeStatus.mock.calls) expect(msg).toMatch(/^✅/);
  });
});
