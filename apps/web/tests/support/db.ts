// Test-only Supabase helpers. Uses the LOCAL stack from apps/web/.env.test.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const TEST_PASSWORD = 'password123';

export const SEED = {
  users: {
    admin: 'admin@test.local',
    amy: 'amy@test.local',
    ben: 'ben@test.local',
  },
  consultantIds: {
    'amy-lin': 'c0000000-0000-0000-0000-000000000001',
    'ben-chen': 'c0000000-0000-0000-0000-000000000002',
    'cathy-wu': 'c0000000-0000-0000-0000-000000000003',
    'david-huang': 'c0000000-0000-0000-0000-000000000004',
    'eva-lee': 'c0000000-0000-0000-0000-000000000005',
  },
  questionSets: {
    assessmentRetired: 'b0000000-0000-0000-0000-000000000000',
    assessmentV1: 'b0000000-0000-0000-0000-000000000001',
    aptitudeV1: 'b0000000-0000-0000-0000-000000000002',
  },
  assessmentQuestions: {
    specialty: 'b1000000-0000-0000-0000-000000000001',
    years: 'b1000000-0000-0000-0000-000000000002',
    region: 'b1000000-0000-0000-0000-000000000003',
    direction: 'b1000000-0000-0000-0000-000000000004',
  },
  companyLine: { lineUrl: 'https://line.me/R/ti/p/@hunterwebs', lineId: '@hunterwebs' },
  consentVersion: '2026-10-01',
} as const;

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} missing — see apps/web/.env.test.example`);
  return v;
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Service-role client: bypasses RLS. Test setup/assertions only. */
export function serviceClient(): SupabaseClient {
  return createClient(env('PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), noSession);
}

/** Anonymous client (public anon key). */
export function anonClient(): SupabaseClient {
  return createClient(env('PUBLIC_SUPABASE_URL'), env('PUBLIC_SUPABASE_ANON_KEY'), noSession);
}

/** Client signed in as a seeded staff user; queries run under that user's RLS. */
export async function clientAs(email: string): Promise<SupabaseClient> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (error) throw new Error(`signIn ${email} failed: ${error.message}`);
  return client;
}

/** Access token for a seeded staff user, for `Authorization: Bearer` in API tests. */
export async function accessTokenFor(email: string): Promise<string> {
  const client = await clientAs(email);
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error(`no session for ${email}`);
  return data.session.access_token;
}

/** Tables written by tests; lists/consultants/staff/settings come from seed.sql and are kept. */
const DYNAMIC_TABLES: Array<[schema: string, table: string]> = [
  ['private', 'contact_audit'],
  ['private', 'contacts'],
  ['public', 'assessment_recommendations'],
  ['public', 'assessments'],
  ['public', 'aptitude_results'],
  ['public', 'article_sources'],
  ['public', 'articles'],
  ['analytics', 'events'],
  ['analytics', 'daily_metrics'],
];

/** Empties every test-written table. Call in beforeEach so specs never depend on each other. */
export async function resetDynamicTables(db: SupabaseClient = serviceClient()): Promise<void> {
  for (const [schema, table] of DYNAMIC_TABLES) {
    // PostgREST refuses unfiltered deletes; `not is null` on a column every row has matches all rows.
    const key = table === 'events' ? 'id' : table === 'daily_metrics' ? 'day' : pkOf(table);
    const { error } = await db.schema(schema).from(table).delete().not(key, 'is', null);
    if (error) throw new Error(`reset ${schema}.${table}: ${error.message}`);
  }
}

function pkOf(table: string): string {
  switch (table) {
    case 'assessment_recommendations':
      return 'assessment_id';
    case 'article_sources':
      return 'article_id';
    case 'contact_audit':
      return 'contact_id';
    default:
      return 'id';
  }
}

export interface StoredEvent {
  type: string;
  path: string;
  props: Record<string, unknown>;
  visitor_id: string;
  session_id: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer_host: string | null;
}

/** All rows in analytics.events, oldest first. */
export async function listEvents(db: SupabaseClient = serviceClient()): Promise<StoredEvent[]> {
  const { data, error } = await db.schema('analytics').from('events').select('*').order('id');
  if (error) throw new Error(`listEvents: ${error.message}`);
  return data as StoredEvent[];
}
