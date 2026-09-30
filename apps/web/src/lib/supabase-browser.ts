// Browser Supabase client for the admin UI (research R5): public anon key + the signed-in user's session.
// Every read and write is checked by RLS in the database.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function browserDb(): SupabaseClient {
  client ??= createClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'hw_admin_session' },
  });
  return client;
}

export async function accessToken(): Promise<string | null> {
  const { data } = await browserDb().auth.getSession();
  return data.session?.access_token ?? null;
}

/** POST to a staff-only /api endpoint with the current session token. */
export async function staffPost(path: string, body?: unknown): Promise<Response> {
  const token = await accessToken();
  return fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function taipeiToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
