// Environment for jobs (Cloudflare Cron Worker bindings or process.env in GitHub Actions / local CLI).
// Secrets are only read here at runtime; nothing is bundled into the website (constitution: 金鑰).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ServiceAccount } from '@hunterwebs/core/google/auth';

export type Env = Record<string, string | undefined>;

export function required(env: Env, key: string): string {
  const v = env[key];
  if (!v) throw new Error(`${key} is not set`);
  return v;
}

export function serverDb(env: Env): SupabaseClient {
  const key = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SECRET_KEY is not set');
  return createClient(required(env, 'SUPABASE_URL'), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Google service account from GOOGLE_SA_EMAIL + GOOGLE_SA_KEY (PEM, `\n` escapes allowed). */
export function googleAccount(env: Env): ServiceAccount {
  return { clientEmail: required(env, 'GOOGLE_SA_EMAIL'), privateKey: required(env, 'GOOGLE_SA_KEY') };
}

export async function triggerBuild(env: Env, fetcher: typeof fetch = fetch): Promise<void> {
  const hook = env.BUILD_HOOK_URL;
  if (!hook) return;
  const res = await fetcher(hook, { method: 'POST' });
  if (!res.ok) throw new Error(`build hook: HTTP ${res.status}`);
}
