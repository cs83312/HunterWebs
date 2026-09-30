// Daily backup to Google Drive — research.md R9, contracts/http-api.md 排程. Exports the public and analytics
// tables as JSON, keeps 30 copies. The private schema (contact details) is NEVER exported (constitution II).
import { gzipSync } from 'node:zlib';
import type { SupabaseClient } from '@supabase/supabase-js';

export const BACKUP_TABLES: [schema: 'public' | 'analytics', table: string][] = [
  ['public', 'consultants'],
  ['public', 'specialties'],
  ['public', 'regions'],
  ['public', 'consultant_specialties'],
  ['public', 'consultant_regions'],
  ['public', 'staff'],
  ['public', 'site_settings'],
  ['public', 'question_sets'],
  ['public', 'questions'],
  ['public', 'matching_config'],
  ['public', 'assessments'],
  ['public', 'assessment_recommendations'],
  ['public', 'aptitude_results'],
  ['public', 'articles'],
  ['public', 'article_sources'],
  ['public', 'occupations_tw'],
  ['public', 'onet_occupations'],
  ['public', 'onet_elements'],
  ['public', 'competency_profiles'],
  ['public', 'profile_items'],
  ['public', 'placement_cases'],
  ['public', 'ai_suggestions'],
  ['analytics', 'daily_metrics'],
];

export const KEEP_COPIES = 30;

export interface BackupTarget {
  upload(name: string, body: Uint8Array, contentType: string): Promise<string>;
  prune(prefix: string, keep: number): Promise<number>;
}

async function dumpTable(db: SupabaseClient, schema: string, table: string): Promise<unknown[]> {
  const rows: unknown[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await db.schema(schema).from(table).select('*').range(from, from + page - 1);
    if (error) throw new Error(`backup ${schema}.${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < page) return rows;
  }
}

export async function runBackup(db: SupabaseClient, target: BackupTarget, now = new Date()) {
  const dump: Record<string, unknown[]> = {};
  for (const [schema, table] of BACKUP_TABLES) {
    if ((schema as string) === 'private') throw new Error('private schema must never be backed up');
    dump[`${schema}.${table}`] = await dumpTable(db, schema, table);
  }
  const name = `hunterwebs-backup-${now.toISOString().slice(0, 10)}.json.gz`;
  const body = gzipSync(JSON.stringify({ createdAt: now.toISOString(), tables: dump }));
  const id = await target.upload(name, body, 'application/gzip');
  const pruned = await target.prune('hunterwebs-backup-', KEEP_COPIES);
  return { file: name, id, tables: Object.keys(dump).length, pruned };
}
