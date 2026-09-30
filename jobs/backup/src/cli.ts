// GitHub Actions entry: `npx tsx jobs/backup/src/cli.ts` with SUPABASE_URL, SUPABASE_SECRET_KEY,
// GOOGLE_SA_EMAIL, GOOGLE_SA_KEY and BACKUP_FOLDER_ID in the environment.
import { createDriveClient } from '@hunterwebs/core/google/drive';
import { googleAccount, required, serverDb } from '../../shared/env';
import { runBackup } from './run';

const env = process.env;
const drive = createDriveClient(googleAccount(env));
const folder = required(env, 'BACKUP_FOLDER_ID');
const result = await runBackup(serverDb(env), {
  upload: (name, body, type) => drive.upload(folder, name, body, type),
  prune: (prefix, keep) => drive.prune(folder, prefix, keep),
});
console.log(JSON.stringify(result));
