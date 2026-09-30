-- T046 [US3] staff & consultant self-service isolation — rls-policies.md #2, FR-033, US3-2
create extension if not exists pgtap with schema extensions;

begin;
select plan(7);

-- Arrange: one draft article authored by ben.
select tests.as_service();
insert into public.articles (id, slug, title, category, background_md, summary_md, analysis_md, conclusion_md,
                             author_id, ai_assisted, status)
values ('e0000000-0000-0000-0000-000000000001', 'ben-draft', '銀行業觀察', 'finance', '背景', '重點', '分析', '結論',
        'a0000000-0000-0000-0000-000000000003', false, 'draft');

select tests.as_user('amy@test.local');
select results_eq(
  $$ select user_id from public.staff $$,
  $$ values ('a0000000-0000-0000-0000-000000000002'::uuid) $$,
  'consultant sees only her own staff row'
);

select is_empty(
  $$ update public.consultants set bio = 'x' where slug = 'ben-chen' returning slug $$,
  'amy cannot update ben''s consultant row'
);

select is_empty(
  $$ update public.articles set title = 'hijacked' where slug = 'ben-draft' returning slug $$,
  'amy cannot update ben''s article'
);

select is_empty(
  $$ delete from public.articles where slug = 'ben-draft' returning slug $$,
  'amy cannot delete ben''s article'
);

select throws_ok(
  $$ update public.staff set role = 'admin' where user_id = 'a0000000-0000-0000-0000-000000000002' $$,
  null, null, 'amy cannot promote herself to admin'
);

select tests.as_user('admin@test.local');
select lives_ok(
  $$ update public.staff set can_review_articles = true where user_id = 'a0000000-0000-0000-0000-000000000003' $$,
  'admin can update staff'
);
select is(
  (select count(*) from public.staff), 3::bigint, 'admin sees every staff row'
);

select * from finish();
rollback;
