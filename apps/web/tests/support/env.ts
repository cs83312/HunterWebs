// Loads apps/web/.env.test for contract tests and jobs tests (local Supabase only).
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, '../../.env.test') });

for (const key of ['PUBLIC_SUPABASE_URL', 'PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
  if (!process.env[key]) {
    throw new Error(
      `${key} is not set. Copy apps/web/.env.test.example to apps/web/.env.test and fill it from \`npx supabase start\`.`,
    );
  }
}
