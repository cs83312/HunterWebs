// Runtime wiring for /api/* on Cloudflare Workers. Secrets come from the Worker environment at request time
// (never import.meta.env), so they are not bundled into dist/ (constitution: 金鑰, T076).
import { env } from 'cloudflare:workers';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createSheetsClient } from '@hunterwebs/core/google/sheets';
import { createRateLimiter } from './rate-limit';

type WorkerEnv = Record<string, string | undefined>;
const vars = env as unknown as WorkerEnv;

function need(key: string): string {
  const v = vars[key];
  if (!v) throw new Error(`${key} is not configured`);
  return v;
}

export const supabaseUrl = () => need('PUBLIC_SUPABASE_URL');

let serverClient: SupabaseClient | null = null;
/** Server key client: bypasses RLS, used only inside /api/* handlers. */
export function serverDb(): SupabaseClient {
  serverClient ??= createClient(supabaseUrl(), vars.SUPABASE_SECRET_KEY ?? need('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return serverClient;
}

export function exportSheets() {
  const email = vars.GOOGLE_SA_EMAIL;
  const key = vars.GOOGLE_SA_KEY;
  const sheet = vars.EXPORT_SHEET_ID;
  return email && key && sheet ? createSheetsClient({ clientEmail: email, privateKey: key }, sheet) : null;
}

export const buildHookUrl = () => vars.BUILD_HOOK_URL ?? '';

// Per-isolate limits (requests per minute per IP).
export const limiters = {
  events: createRateLimiter(120),
  assessments: createRateLimiter(10),
  aptitude: createRateLimiter(10),
};
