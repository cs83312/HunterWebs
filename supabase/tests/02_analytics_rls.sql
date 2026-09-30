-- T027 [US1] analytics schema is closed to direct access — rls-policies.md #4 (first half), FR-024
create extension if not exists pgtap with schema extensions;

begin;
select plan(7);

-- Arrange: one event + one metric row as the service role.
select tests.as_service();
insert into analytics.events (ts, visitor_id, session_id, type, path, props)
values (now(), gen_random_uuid(), gen_random_uuid(), 'page_view', '/', '{"pageKind":"home"}');
insert into analytics.daily_metrics (day, metric, dim_key, dim_value, value)
values (current_date, 'visits', 'all', 'all', 1);

select tests.as_anon();
select is(tests.visible_count('select * from analytics.events'), 0::bigint, 'anon cannot read analytics.events');
select is(tests.visible_count('select * from analytics.daily_metrics'), 0::bigint, 'anon cannot read analytics.daily_metrics');

select tests.as_user('amy@test.local');
select is(tests.visible_count('select * from analytics.events'), 0::bigint, 'consultant cannot read analytics.events');
select is(tests.visible_count('select * from analytics.daily_metrics'), 0::bigint, 'consultant cannot read analytics.daily_metrics');

select tests.as_user('admin@test.local');
select is(tests.visible_count('select * from analytics.events'), 0::bigint, 'even admin cannot select analytics.events directly');
select is(tests.visible_count('select * from analytics.daily_metrics'), 0::bigint, 'admin reads metrics only through aggregate functions');

select tests.as_anon();
select throws_ok(
  $$ insert into analytics.events (ts, visitor_id, session_id, type, path, props)
     values (now(), gen_random_uuid(), gen_random_uuid(), 'page_view', '/', '{}') $$,
  '42501', null, 'anon cannot insert events directly (must go through /api/events)'
);

select * from finish();
rollback;
