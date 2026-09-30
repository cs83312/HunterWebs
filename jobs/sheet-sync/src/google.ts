// Wires runSheetSync to the real consultant sheet (tab `consultants`) and Supabase Storage.
import type { SupabaseClient } from '@supabase/supabase-js';
import { createDriveClient, driveFileId } from '@hunterwebs/core/google/drive';
import { createSheetsClient } from '@hunterwebs/core/google/sheets';
import { googleAccount, required, serverDb, triggerBuild, type Env } from '../../shared/env';
import { runSheetSync, type Row, type SheetSyncDeps } from './sync';

const TAB = 'consultants';
const PHOTO_BUCKET = 'consultant-photos';
const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function columnLetter(index: number): string {
  let s = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

export function sheetSyncDeps(env: Env, db: SupabaseClient = serverDb(env)): SheetSyncDeps {
  const sa = googleAccount(env);
  const sheets = createSheetsClient(sa, required(env, 'CONSULTANT_SHEET_ID'));
  const drive = createDriveClient(sa);
  let statusColumn: string | null = null;

  return {
    db,
    now: () => new Date(),
    async readSheet(): Promise<Row[]> {
      const [header, ...lines] = await sheets.readRange(TAB);
      if (!header) throw new Error('consultant sheet is empty');
      const statusIndex = header.indexOf('sync_status');
      statusColumn = statusIndex === -1 ? null : columnLetter(statusIndex);
      return lines.map((cells) => Object.fromEntries(header.map((key, i) => [key, cells[i] ?? ''])));
    },
    async writeStatus(rowIndex, message) {
      if (!statusColumn) return;
      await sheets.writeRange(`${TAB}!${statusColumn}${rowIndex + 2}`, [[message]]);
    },
    async fetchPhoto(photoUrl, slug) {
      try {
        const fileId = driveFileId(photoUrl);
        let bytes: ArrayBuffer;
        let contentType: string;
        if (fileId) ({ bytes, contentType } = await drive.download(fileId));
        else if (photoUrl.startsWith('https://')) {
          const res = await fetch(photoUrl);
          if (!res.ok) return null;
          bytes = await res.arrayBuffer();
          contentType = res.headers.get('content-type') ?? '';
        } else return null;
        const ext = PHOTO_TYPES[contentType.split(';')[0].trim()];
        if (!ext || bytes.byteLength > 2 * 1024 * 1024) return null;
        const path = `${slug}.${ext}`;
        const { error } = await db.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType, upsert: true });
        return error ? null : path;
      } catch {
        return null;
      }
    },
    triggerBuild: () => triggerBuild(env),
  };
}

export function runSheetSyncFromEnv(env: Env) {
  return runSheetSync(sheetSyncDeps(env));
}
