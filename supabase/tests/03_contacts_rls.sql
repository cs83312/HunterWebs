-- T040 [US2] private.contacts isolation — rls-policies.md #1 and #6, FR-014a, FR-014b
create extension if not exists pgtap with schema extensions;

begin;
select plan(8);

select tests.as_service();
create temp table t_ids on commit drop as
  select tests.make_assessment(array['amy-lin'], true) as assessment_id;
grant select on t_ids to anon, authenticated, service_role;

-- #1 only the recommended consultant sees the contact
select tests.as_user('amy@test.local');
select is(
  (select count(*) from private.contacts where assessment_id = (select assessment_id from t_ids)),
  1::bigint, 'amy (recommended) sees the contact'
);

select tests.as_user('ben@test.local');
select is(
  tests.visible_count('select * from private.contacts'), 0::bigint,
  'ben (not recommended) cannot see — not even a count'
);

select tests.as_anon();
select is(
  tests.visible_count('select * from private.contacts'), 0::bigint, 'anon sees no contacts'
);

-- consultants cannot create contacts
select tests.as_user('amy@test.local');
select throws_ok(
  $$ insert into private.contacts (assessment_id, email, consent_version, consented_at, last_interaction_at)
     values ((select assessment_id from t_ids), 'x@example.com', '2026-10-01', now(), now()) $$,
  null, null, 'consultant cannot insert contacts'
);

-- amy may touch last_interaction_at on her visible contact, but nothing else
select isnt_empty(
  $$ update private.contacts set last_interaction_at = now()
     where assessment_id = (select assessment_id from t_ids) returning id $$,
  'amy can update last_interaction_at'
);
select throws_ok(
  $$ update private.contacts set email = 'changed@example.com'
     where assessment_id = (select assessment_id from t_ids) $$,
  null, null, 'amy cannot update email'
);

-- #6 admin delete keeps the anonymous assessment and writes an audit row without PII
select tests.as_user('admin@test.local');
delete from private.contacts where assessment_id = (select assessment_id from t_ids);

select tests.as_service();
select is(
  (select count(*) from public.assessments where id = (select assessment_id from t_ids)),
  1::bigint, 'assessment survives contact deletion'
);
select ok(
  exists (
    select 1 from private.contact_audit a
    where a.action = 'delete' and a.at > now() - interval '1 minute'
      and to_jsonb(a)::text not like '%@example.com%'
  ),
  'contact_audit has a delete row that holds no email'
);

select * from finish();
rollback;
