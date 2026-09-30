-- T054 [US4] aptitude_results only through a masked aggregate — FR-017, US4-3, SC-008
create extension if not exists pgtap with schema extensions;

begin;
select plan(6);

-- Arrange: 6 results (analytical high) + 2 results (people high) on the same day.
select tests.as_service();
insert into public.aptitude_results (set_id, scores, suggested_jobs, created_at)
select 'b0000000-0000-0000-0000-000000000002',
       '{"analytical":90,"people":40,"execution":50,"innovation":60}'::jsonb,
       '{資料分析師,製程整合工程師,財務分析師}', current_date
from generate_series(1, 6);
insert into public.aptitude_results (set_id, scores, suggested_jobs, created_at)
select 'b0000000-0000-0000-0000-000000000002',
       '{"analytical":30,"people":95,"execution":50,"innovation":40}'::jsonb,
       '{業務經理,人資夥伴,客戶成功經理}', current_date
from generate_series(1, 2);

select tests.as_user('admin@test.local');
select is(
  tests.visible_count('select * from public.aptitude_results'), 0::bigint,
  'admin cannot select aptitude_results directly'
);

select lives_ok(
  $$ select * from analytics.aptitude_distribution(current_date - 1, current_date) $$,
  'admin can call aptitude_distribution'
);

-- Bucket counts below 5 must be masked (null); the 6-strong bucket is visible.
select ok(
  (select bool_and(count is null or count >= 5)
   from analytics.aptitude_distribution(current_date - 1, current_date)),
  'no visible bucket smaller than 5'
);
select ok(
  exists (select 1 from analytics.aptitude_distribution(current_date - 1, current_date) where count = 6),
  'bucket with 6 results is shown'
);
select ok(
  exists (select 1 from analytics.aptitude_distribution(current_date - 1, current_date) where count is null),
  'bucket with 2 results is masked as null'
);

select tests.as_user('amy@test.local');
select throws_ok(
  $$ select * from analytics.aptitude_distribution(current_date - 1, current_date) $$,
  '42501', null, 'consultant cannot call aptitude_distribution'
);

select * from finish();
rollback;
