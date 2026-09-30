-- T042 [US2] Contact retention purge — data-model private.contacts, site_settings.contact_retention_days = 730
create extension if not exists pgtap with schema extensions;

begin;
select plan(4);

select tests.as_service();
create temp table t_ids on commit drop as
  select tests.make_assessment(array['amy-lin'], true) as old_one,
         tests.make_assessment(array['amy-lin'], true) as recent_one;

update private.contacts set last_interaction_at = now() - interval '731 days'
  where assessment_id = (select old_one from t_ids);
update private.contacts set last_interaction_at = now() - interval '729 days'
  where assessment_id = (select recent_one from t_ids);

select lives_ok($$ select private.purge_expired_contacts(now()) $$, 'purge runs');

select is(
  (select count(*) from private.contacts where assessment_id = (select old_one from t_ids)),
  0::bigint, '731-day-old contact is purged'
);
select is(
  (select count(*) from private.contacts where assessment_id = (select recent_one from t_ids)),
  1::bigint, '729-day-old contact is kept'
);
select ok(
  exists (select 1 from private.contact_audit where action = 'expire'),
  'purge writes an expire audit row'
);

select * from finish();
rollback;
