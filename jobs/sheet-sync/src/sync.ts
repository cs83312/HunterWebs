// Consultant sheet → Supabase — contracts/consultant-sheet.md 同步規則, research.md R4, FR-035, FR-037.
// Invalid rows never overwrite the database; rows missing from the sheet are paused, never deleted.
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseConsultantRow, type ConsultantInput } from '@hunterwebs/core/schemas/consultant-row';

export type Row = Record<string, string>;

export interface SheetSyncDeps {
  readSheet(): Promise<Row[]>;
  db: SupabaseClient;
  /** Writes the `sync_status` cell of the n-th data row (0-based, header excluded). */
  writeStatus(rowIndex: number, message: string): Promise<void>;
  /** Stores the photo and returns its Storage path, or null when there is none / it cannot be fetched. */
  fetchPhoto(photoUrl: string, slug: string): Promise<string | null>;
  triggerBuild(): Promise<void>;
  now(): Date;
}

export interface SheetSyncResult {
  skipped: boolean;
  changed: number;
  failed: number;
  reason?: string;
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function taipeiStamp(d: Date): string {
  return new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ');
}

interface Existing {
  id: string;
  slug: string;
  status: 'active' | 'paused';
  sheet_row_hash: string | null;
  photo_path: string | null;
}

async function writeConsultant(
  db: SupabaseClient,
  v: ConsultantInput,
  hash: string,
  photoPath: string | null,
  specialtyIds: Map<string, string>,
  existing: Existing | undefined,
  syncedAt: string,
): Promise<void> {
  const row = {
    slug: v.slug,
    name: v.name,
    photo_path: photoPath,
    bio: v.bio,
    service_hours: v.serviceHours,
    line_url: v.lineUrl,
    line_id: v.lineId,
    career_levels: v.careerLevels,
    status: v.status,
    sort_order: v.sortOrder,
    sheet_row_hash: hash,
    synced_at: syncedAt,
  };
  let id = existing?.id;
  if (id) {
    const { error } = await db.from('consultants').update(row).eq('id', id);
    if (error) throw error;
  } else {
    const { data, error } = await db.from('consultants').insert(row).select('id').single();
    if (error) throw error;
    id = data.id as string;
  }

  const { error: e1 } = await db.from('consultant_specialties').delete().eq('consultant_id', id);
  if (e1) throw e1;
  const { error: e2 } = await db
    .from('consultant_specialties')
    .insert(v.specialties.map((code) => ({ consultant_id: id, specialty_id: specialtyIds.get(code)! })));
  if (e2) throw e2;
  const { error: e3 } = await db.from('consultant_regions').delete().eq('consultant_id', id);
  if (e3) throw e3;
  const { error: e4 } = await db.from('consultant_regions').insert(v.regions.map((code) => ({ consultant_id: id, region_code: code })));
  if (e4) throw e4;
}

export async function runSheetSync(deps: SheetSyncDeps): Promise<SheetSyncResult> {
  const { db, now } = deps;

  let rows: Row[];
  try {
    rows = await deps.readSheet();
  } catch (e) {
    // Sheet unreadable: change nothing this round (FR-037).
    return { skipped: true, changed: 0, failed: 0, reason: e instanceof Error ? e.message : String(e) };
  }

  const [specRes, regionRes, existingRes] = await Promise.all([
    db.from('specialties').select('id, code'),
    db.from('regions').select('code'),
    db.from('consultants').select('id, slug, status, sheet_row_hash, photo_path'),
  ]);
  if (specRes.error || regionRes.error || existingRes.error) {
    return { skipped: true, changed: 0, failed: 0, reason: 'database unavailable' };
  }
  const specialtyIds = new Map(specRes.data.map((s) => [s.code as string, s.id as string]));
  const lists = { specialties: [...specialtyIds.keys()], regions: regionRes.data.map((r) => r.code as string) };
  const existing = new Map((existingRes.data as Existing[]).map((c) => [c.slug, c]));

  const syncedAt = now().toISOString();
  const stamp = taipeiStamp(now());
  const seenSlugs = new Set<string>();
  let changed = 0;
  let failed = 0;

  for (const [i, raw] of rows.entries()) {
    const rawSlug = (raw.slug ?? '').trim();
    if (rawSlug) seenSlugs.add(rawSlug);
    // Fully empty rows (e.g. trailing blank lines in the sheet) are ignored.
    if (Object.entries(raw).every(([k, v]) => k === 'sync_status' || !String(v ?? '').trim())) continue;

    const parsed = parseConsultantRow(raw, lists);
    if (!parsed.ok) {
      failed += 1;
      await deps.writeStatus(i, `❌ ${parsed.errors.join('；')}`);
      continue;
    }
    const v = parsed.value;
    const hash = await sha256(JSON.stringify(v));
    const current = existing.get(v.slug);
    if (current && current.sheet_row_hash === hash && current.status === v.status) continue;

    try {
      let photoPath = current?.photo_path ?? null;
      if (!v.photo) photoPath = null;
      else if (!current || current.sheet_row_hash !== hash) photoPath = (await deps.fetchPhoto(v.photo, v.slug)) ?? photoPath;

      await writeConsultant(db, v, hash, photoPath, specialtyIds, current, syncedAt);
      changed += 1;
      const warn = parsed.warnings.length > 0;
      const state = v.status === 'active' ? '已上線' : '已暫停';
      await deps.writeStatus(i, warn ? `⚠️ ${stamp} ${state}；${parsed.warnings.join('；')}` : `✅ ${stamp} ${state}`);
    } catch {
      failed += 1;
      await deps.writeStatus(i, '❌ 系統暫時無法寫入，下次同步會自動重試');
    }
  }

  // Consultants removed from the sheet are paused, keeping their history (rule 4).
  for (const c of existing.values()) {
    if (seenSlugs.has(c.slug) || c.status === 'paused') continue;
    const { error } = await db.from('consultants').update({ status: 'paused', sheet_row_hash: null, synced_at: syncedAt }).eq('id', c.id);
    if (!error) changed += 1;
  }

  if (changed > 0) await deps.triggerBuild();
  return { skipped: false, changed, failed };
}
