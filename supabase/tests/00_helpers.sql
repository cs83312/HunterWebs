-- Shared pgTAP helpers. Loaded first (file name sorts first) by `supabase test db`.
-- Creates the `tests` schema; functions persist for later files in the same run.

create extension if not exists pgtap with schema extensions;

begin;
select plan(1);

create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Act as an anonymous visitor (public anon key).
create or replace function tests.as_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end $$;

-- Act as a signed-in staff user, looked up by email in auth.users.
create or replace function tests.as_user(p_email text) returns void
language plpgsql as $$
declare
  v_id uuid;
begin
  -- Reset first: the previous role (anon / service_role) cannot read auth.users.
  execute 'reset role';
  select id into v_id from auth.users where email = p_email;
  if v_id is null then
    raise exception 'tests.as_user: no auth user with email %', p_email;
  end if;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id::text, 'role', 'authenticated', 'email', p_email)::text, true);
  execute 'set local role authenticated';
end $$;

-- Act as server-side API / scheduled job (service role key, bypasses RLS).
create or replace function tests.as_service() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  execute 'set local role service_role';
end $$;

-- Number of rows the CURRENT role can see for p_sql (a SELECT). A permission error counts as 0,
-- so "cannot read" holds whether access is closed by a revoked grant or by RLS.
create or replace function tests.visible_count(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', p_sql) into n;
  return n;
exception when insufficient_privilege then
  return 0;
end $$;

-- Create one anonymous assessment recommending the given consultant slugs (rank = array order).
-- When p_with_contact is true, also creates a consented private.contacts row
-- (email = 'seeker+<assessment id prefix>@example.com').
-- Runs as the caller's current role; call tests.as_service() first.
create or replace function tests.make_assessment(p_recommended text[], p_with_contact boolean)
returns uuid
language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_slug text;
  v_rank int := 0;
begin
  insert into public.assessments (id, set_id, answers, report, fallback_to_company, source, created_at)
  values (
    v_id,
    'b0000000-0000-0000-0000-000000000001',
    '{"b1000000-0000-0000-0000-000000000001": ["semi.advanced-process"], "b1000000-0000-0000-0000-000000000002": 10, "b1000000-0000-0000-0000-000000000003": "HSZ", "b1000000-0000-0000-0000-000000000004": "deepen"}'::jsonb,
    '{"positioning": "測試用報告", "directions": ["製程整合"]}'::jsonb,
    coalesce(array_length(p_recommended, 1), 0) = 0,
    null,
    now()
  );

  foreach v_slug in array coalesce(p_recommended, '{}') loop
    v_rank := v_rank + 1;
    insert into public.assessment_recommendations (assessment_id, consultant_id, rank, score, reasons)
    select v_id, c.id, v_rank, 100 - v_rank, array['測試推薦理由']
    from public.consultants c where c.slug = v_slug;
  end loop;

  if p_with_contact then
    insert into private.contacts (
      id, assessment_id, name, email, phone, line_id, consent_version, consented_at, last_interaction_at, created_at
    ) values (
      gen_random_uuid(), v_id, '測試求職者', 'seeker+' || left(v_id::text, 8) || '@example.com',
      null, null, '2026-10-01', now(), now(), now()
    );
  end if;

  return v_id;
end $$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

select pass('tests helpers installed');
select * from finish();
commit;
