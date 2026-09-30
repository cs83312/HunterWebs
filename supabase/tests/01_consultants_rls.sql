-- T026 [US1] consultants & site_settings permissions — rls-policies.md #3, FR-033, FR-034
create extension if not exists pgtap with schema extensions;

begin;
select plan(9);

-- Arrange: pause ben (as service) so anon visibility can be checked.
select tests.as_service();
update public.consultants set status = 'paused' where slug = 'ben-chen';

-- anon only sees active consultants
select tests.as_anon();
select results_eq(
  $$ select slug from public.consultants order by slug $$,
  $$ values ('amy-lin'), ('cathy-wu'), ('david-huang'), ('eva-lee') $$,
  'anon cannot see paused consultants'
);

select throws_ok(
  $$ insert into public.consultants (slug, name, bio, service_hours, career_levels, status, sort_order)
     values ('evil-one', 'X', 'x', 'x', '{mid}', 'active', 9) $$,
  '42501', null, 'anon cannot insert consultants'
);

select is_empty(
  $$ update public.consultants set name = 'hacked' where slug = 'amy-lin' returning slug $$,
  'anon cannot update consultants'
);

-- consultant (amy) cannot write consultants either (her card comes from the sheet)
select tests.as_user('amy@test.local');
select is_empty(
  $$ update public.consultants set bio = 'changed' where slug = 'amy-lin' returning slug $$,
  'consultant cannot update consultants, not even her own row'
);

-- admin may change status only
select tests.as_user('admin@test.local');
select isnt_empty(
  $$ update public.consultants set status = 'paused' where slug = 'cathy-wu' returning slug $$,
  'admin can update status'
);
select throws_ok(
  $$ update public.consultants set name = 'renamed' where slug = 'cathy-wu' $$,
  null, null, 'admin cannot update name (only status)'
);

-- site_settings: public columns readable by anon, private ones not
select tests.as_anon();
select lives_ok(
  $$ select company_line_url, company_line_id, consent_version, consent_text from public.site_settings $$,
  'anon can read public site_settings columns'
);
select throws_ok(
  $$ select usage from public.site_settings $$,
  '42501', null, 'anon cannot read non-public site_settings columns'
);
select throws_ok(
  $$ select contact_retention_days from public.site_settings $$,
  '42501', null, 'anon cannot read retention setting'
);

select * from finish();
rollback;
