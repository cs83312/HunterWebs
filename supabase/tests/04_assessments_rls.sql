-- T041 [US2] assessments, recommendations, config and question sets — rls-policies.md #7
create extension if not exists pgtap with schema extensions;

begin;
select plan(7);

select tests.as_service();
create temp table t_ids on commit drop as
  select tests.make_assessment(array['amy-lin'], false) as for_amy,
         tests.make_assessment(array['ben-chen'], false) as for_ben;
grant select on t_ids to anon, authenticated, service_role;

select tests.as_user('amy@test.local');
select results_eq(
  $$ select id from public.assessments order by id $$,
  $$ select for_amy from t_ids $$,
  'consultant only sees assessments that recommended her'
);
select results_eq(
  $$ select distinct consultant_id from public.assessment_recommendations $$,
  $$ values ('c0000000-0000-0000-0000-000000000001'::uuid) $$,
  'consultant only sees her own recommendation rows'
);

select tests.as_anon();
select is(tests.visible_count('select * from public.assessments'), 0::bigint, 'anon sees no assessments');
select is(tests.visible_count('select * from public.matching_config'), 0::bigint, 'anon cannot read matching_config');
select results_eq(
  $$ select distinct status::text from public.question_sets $$,
  $$ values ('published') $$,
  'anon only sees published question sets'
);

select tests.as_user('amy@test.local');
select is(tests.visible_count('select * from public.matching_config'), 0::bigint, 'consultant cannot read matching_config');

-- published questions are immutable, even for admin
select tests.as_user('admin@test.local');
select throws_ok(
  $$ update public.questions set prompt = '改題目'
     where set_id = 'b0000000-0000-0000-0000-000000000001' $$,
  null, null, 'questions of a published set cannot be modified'
);

select * from finish();
rollback;
