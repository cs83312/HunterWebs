-- 001-headhunter-platform: schemas, enums and tables. Column names follow data-model.md.
-- Permissions live in 20260928000003_rls.sql; rules and triggers in 20260928000002_functions_triggers.sql.

create schema if not exists private;
create schema if not exists analytics;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.consultant_status as enum ('active', 'paused');
create type public.staff_role as enum ('consultant', 'admin');
create type public.question_set_kind as enum ('assessment', 'aptitude');
create type public.question_set_status as enum ('draft', 'published', 'retired');
create type public.question_type as enum ('single', 'multi', 'likert5', 'region', 'specialty', 'years');
create type public.article_category as enum ('tech', 'finance', 'management');
create type public.article_status as enum ('draft', 'in_review', 'published', 'archived');
create type public.competency_status as enum ('draft', 'confirmed');
create type public.profile_item_kind as enum ('skill', 'trait', 'indicator');
create type public.profile_item_source as enum ('tw', 'onet', 'case');
create type public.ai_suggestion_target as enum ('profile_mapping', 'profile_item');
create type public.ai_suggestion_status as enum ('pending', 'confirmed', 'rejected');

-- ---------------------------------------------------------------------------
-- §1 Consultants and lists
-- ---------------------------------------------------------------------------
create table public.consultants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null check (char_length(name) between 1 and 20),
  photo_path text,
  bio text not null default '' check (char_length(bio) <= 300),
  service_hours text not null default '' check (char_length(service_hours) <= 60),
  -- Not constrained: the sheet sync treats a malformed LINE URL as empty (FR-005).
  line_url text,
  line_id text,
  career_levels text[] not null default '{}'
    check (career_levels <@ array['junior', 'mid', 'senior', 'executive']),
  status public.consultant_status not null default 'active',
  sort_order int not null default 0,
  sheet_row_hash text,
  synced_at timestamptz not null default now()
);

create table public.specialties (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  parent_id uuid references public.specialties (id)
);

create table public.regions (
  code text primary key,
  name text not null
);

create table public.consultant_specialties (
  consultant_id uuid not null references public.consultants (id) on delete cascade,
  specialty_id uuid not null references public.specialties (id) on delete cascade,
  primary key (consultant_id, specialty_id)
);

create table public.consultant_regions (
  consultant_id uuid not null references public.consultants (id) on delete cascade,
  region_code text not null references public.regions (code) on delete cascade,
  primary key (consultant_id, region_code)
);

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.staff_role not null,
  consultant_id uuid unique references public.consultants (id),
  can_review_articles boolean not null default false,
  check (role <> 'consultant' or consultant_id is not null)
);

create table public.site_settings (
  id int primary key default 1 check (id = 1),
  company_line_url text not null check (company_line_url ~ '^https://(line\.me|lin\.ee)/'),
  company_line_id text,
  consent_version text not null,
  consent_text text not null,
  small_cell_threshold int not null default 5 check (small_cell_threshold > 0),
  contact_retention_days int not null default 730 check (contact_retention_days > 0),
  usage jsonb not null default '{"bytes": 0, "warn": false}'
);

-- ---------------------------------------------------------------------------
-- §2 Question sets, assessments and recommendations
-- ---------------------------------------------------------------------------
create table public.question_sets (
  id uuid primary key default gen_random_uuid(),
  kind public.question_set_kind not null,
  version int not null,
  status public.question_set_status not null default 'draft',
  dimensions jsonb,
  job_mapping jsonb,
  unique (kind, version)
);

-- Only one published set per kind.
create unique index question_sets_one_published on public.question_sets (kind) where status = 'published';

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.question_sets (id) on delete cascade,
  "order" int not null,
  type public.question_type not null,
  prompt text not null,
  options jsonb not null default '{}',
  required boolean not null default true,
  maps_to text,
  unique (set_id, "order")
);

create table public.matching_config (
  id int primary key default 1 check (id = 1),
  w_specialty_exact numeric not null default 0,
  w_specialty_parent numeric not null default 0,
  w_region numeric not null default 0,
  w_level numeric not null default 0,
  w_direction numeric not null default 0,
  w_competency numeric not null default 0,
  min_score numeric not null default 0,
  max_recommendations int not null default 3 check (max_recommendations between 1 and 3),
  updated_at timestamptz not null default now()
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.question_sets (id),
  answers jsonb not null,
  report jsonb,
  fallback_to_company boolean not null default false,
  source jsonb,
  created_at timestamptz not null default now()
);

-- Decides which consultants can see a contact.
create table public.assessment_recommendations (
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  consultant_id uuid not null references public.consultants (id) on delete cascade,
  rank int not null check (rank between 1 and 3),
  score numeric not null,
  reasons text[] not null default '{}',
  primary key (assessment_id, consultant_id)
);

create index assessment_recommendations_consultant_idx on public.assessment_recommendations (consultant_id);

-- The only table holding personal data.
create table private.contacts (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null unique references public.assessments (id) on delete cascade,
  name text,
  email text,
  phone text,
  line_id text,
  consent_version text not null,
  consented_at timestamptz not null,
  last_interaction_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (coalesce(name, email, phone, line_id) is not null)
);

create index contacts_last_interaction_idx on private.contacts (last_interaction_at);

-- Records actions only; never copies personal data. No FK: rows outlive the contact.
create table private.contact_audit (
  id bigint generated always as identity primary key,
  contact_id uuid not null,
  action text not null check (action in ('create', 'delete', 'expire')),
  actor uuid,
  at timestamptz not null default now()
);

-- De-identified: no visitor id or source, and a date instead of a timestamp (US4-3).
create table public.aptitude_results (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.question_sets (id),
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  suggested_jobs text[] not null check (cardinality(suggested_jobs) >= 3),
  created_at date not null default current_date
);

-- ---------------------------------------------------------------------------
-- §3 Articles
-- ---------------------------------------------------------------------------
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 60),
  category public.article_category not null,
  background_md text not null check (btrim(background_md) <> ''),
  summary_md text not null check (btrim(summary_md) <> ''),
  analysis_md text not null check (btrim(analysis_md) <> ''),
  conclusion_md text not null check (btrim(conclusion_md) <> ''),
  author_id uuid not null references public.staff (user_id),
  ai_assisted boolean not null default false,
  reviewer_id uuid references public.staff (user_id),
  status public.article_status not null default 'draft',
  published_at timestamptz
);

create table public.article_sources (
  article_id uuid not null references public.articles (id) on delete cascade,
  "order" int not null,
  title text not null,
  url text not null check (url ~ '^https://'),
  last_checked_at timestamptz,
  check_ok boolean not null default false,
  primary key (article_id, "order")
);

-- ---------------------------------------------------------------------------
-- §4 Analytics
-- ---------------------------------------------------------------------------
create table analytics.events (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  visitor_id uuid not null,
  session_id uuid not null,
  type text not null,
  path text not null check (position('?' in path) = 0),
  props jsonb not null default '{}',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  referrer_host text
);

create index events_ts_idx on analytics.events (ts);

create table analytics.daily_metrics (
  day date not null,
  metric text not null,
  dim_key text not null,
  dim_value text not null,
  value int not null,
  primary key (day, metric, dim_key, dim_value)
);

-- ---------------------------------------------------------------------------
-- §5 Competency database (structure only this phase)
-- ---------------------------------------------------------------------------
create table public.occupations_tw (
  code text primary key,
  name text not null,
  level int not null,
  parent_code text references public.occupations_tw (code),
  source_version text not null
);

create table public.onet_occupations (
  soc_code text primary key,
  title text not null,
  title_zh text,
  onet_version text not null
);

create table public.onet_elements (
  soc_code text not null references public.onet_occupations (soc_code) on delete cascade,
  element_id text not null,
  element_name text not null,
  category text not null,
  importance numeric,
  primary key (soc_code, element_id)
);

create table public.competency_profiles (
  id uuid primary key default gen_random_uuid(),
  job_title text not null,
  tw_code text references public.occupations_tw (code),
  onet_soc text references public.onet_occupations (soc_code),
  specialty_id uuid references public.specialties (id),
  status public.competency_status not null default 'draft'
);

create table public.profile_items (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.competency_profiles (id) on delete cascade,
  kind public.profile_item_kind not null,
  name text not null,
  weight numeric not null default 0,
  source public.profile_item_source not null,
  source_ref text
);

-- FR-030: exactly these columns; nothing that identifies a person or company.
create table public.placement_cases (
  id uuid primary key default gen_random_uuid(),
  industry text not null,
  job_title text not null,
  level text not null check (level in ('junior', 'mid', 'senior', 'executive')),
  key_skills text[] not null default '{}',
  success_factors text not null,
  year int not null
);

create table public.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  target public.ai_suggestion_target not null,
  payload jsonb not null,
  model text not null,
  status public.ai_suggestion_status not null default 'pending',
  decided_by uuid references public.staff (user_id),
  decided_at timestamptz
);
