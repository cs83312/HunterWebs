-- T070 [US7] Competency DB structure and review flow — FR-028..030, data-model §5
create extension if not exists pgtap with schema extensions;

begin;
select plan(7);

-- FR-030: placement_cases has exactly the de-identified columns, nothing that can name a person or company.
select set_eq(
  $$ select column_name::text from information_schema.columns
     where table_schema = 'public' and table_name = 'placement_cases' $$,
  array['id', 'industry', 'job_title', 'level', 'key_skills', 'success_factors', 'year'],
  'placement_cases columns are exactly the de-identified set'
);

-- Review flow on the seeded pending suggestion.
select tests.as_user('admin@test.local');
select lives_ok(
  $$ update public.ai_suggestions set status = 'confirmed',
       decided_by = 'a0000000-0000-0000-0000-000000000001', decided_at = now()
     where id = 'f2000000-0000-0000-0000-000000000001' $$,
  'admin confirms a pending suggestion'
);
select ok(
  exists (select 1 from public.profile_items
          where source_ref = 'f2000000-0000-0000-0000-000000000001' and name = '統計製程管制（SPC）'),
  'confirming creates a profile_item whose source_ref is the suggestion id'
);
select throws_ok(
  $$ update public.ai_suggestions set status = 'pending' where id = 'f2000000-0000-0000-0000-000000000001' $$,
  null, null, 'confirmed → pending is not allowed'
);

-- pending → rejected is allowed (on a fresh suggestion)
select tests.as_service();
insert into public.ai_suggestions (id, target, payload, model, status)
values ('f2000000-0000-0000-0000-000000000002', 'profile_item',
        '{"profile_id":"f0000000-0000-0000-0000-000000000001","kind":"skill","name":"X"}', 'claude-sonnet-5', 'pending');
select tests.as_user('admin@test.local');
select lives_ok(
  $$ update public.ai_suggestions set status = 'rejected',
       decided_by = 'a0000000-0000-0000-0000-000000000001', decided_at = now()
     where id = 'f2000000-0000-0000-0000-000000000002' $$,
  'admin rejects a pending suggestion'
);

-- consultants: read-only
select tests.as_user('amy@test.local');
select isnt_empty($$ select * from public.competency_profiles $$, 'consultant can read competency profiles');
select throws_ok(
  $$ insert into public.placement_cases (industry, job_title, level, key_skills, success_factors, year)
     values ('x', 'x', 'mid', '{}', 'x', 2026) $$,
  null, null, 'consultant cannot write the competency database'
);

select * from finish();
rollback;
