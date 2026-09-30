-- T065 [US6] Dashboard functions — rls-policies.md #4 (second half), SC-008
create extension if not exists pgtap with schema extensions;

begin;
select plan(6);

select tests.as_service();
insert into analytics.events (ts, visitor_id, session_id, type, path, props)
select now(), gen_random_uuid(), gen_random_uuid(), 'page_view', '/', '{"pageKind":"home"}'
from generate_series(1, 8);
insert into analytics.daily_metrics (day, metric, dim_key, dim_value, value)
values (current_date, 'visits', 'all', 'all', 8);

select tests.as_user('admin@test.local');
select lives_ok(
  $$ select * from analytics.dashboard_summary(current_date - 30, current_date) $$,
  'admin can call dashboard_summary'
);
select lives_ok(
  $$ select * from analytics.top_paths(current_date - 30, current_date, 10) $$,
  'admin can call top_paths'
);
select ok(
  not exists (
    select 1 from information_schema.routines r
    join information_schema.parameters p on p.specific_schema = r.specific_schema and p.specific_name = r.specific_name
    where r.routine_schema = 'analytics'
      and r.routine_name in ('dashboard_summary', 'top_paths')
      and p.parameter_mode in ('OUT', 'INOUT')
      and p.parameter_name in ('visitor_id', 'session_id')
  ),
  'dashboard functions do not return visitor_id / session_id'
);

select tests.as_user('amy@test.local');
select throws_ok(
  $$ select * from analytics.dashboard_summary(current_date - 30, current_date) $$,
  '42501', null, 'consultant cannot call dashboard_summary'
);

select tests.as_anon();
select throws_ok(
  $$ select * from analytics.dashboard_summary(current_date - 30, current_date) $$,
  '42501', null, 'anon cannot call dashboard_summary'
);
select throws_ok(
  $$ select * from analytics.top_paths(current_date - 30, current_date, 10) $$,
  '42501', null, 'anon cannot call top_paths'
);

select * from finish();
rollback;
