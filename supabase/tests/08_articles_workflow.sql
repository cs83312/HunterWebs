-- T058 [US5] Article review & publish rules — rls-policies.md #5, FR-021, data-model articles state machine
create extension if not exists pgtap with schema extensions;

begin;
select plan(8);

select tests.as_service();
insert into public.articles (id, slug, title, category, background_md, summary_md, analysis_md, conclusion_md,
                             author_id, ai_assisted, status) values
  ('e0000000-0000-0000-0000-000000000011', 'amy-review', '製程趨勢', 'tech', 'b', 's', 'a', 'c',
   'a0000000-0000-0000-0000-000000000002', false, 'in_review'),
  ('e0000000-0000-0000-0000-000000000012', 'admin-ai', 'AI 協作文章', 'tech', 'b', 's', 'a', 'c',
   'a0000000-0000-0000-0000-000000000001', true, 'in_review'),
  ('e0000000-0000-0000-0000-000000000013', 'amy-draft', '草稿', 'tech', 'b', 's', 'a', 'c',
   'a0000000-0000-0000-0000-000000000002', false, 'draft'),
  ('e0000000-0000-0000-0000-000000000014', 'amy-live', '已發布', 'finance', 'b', 's', 'a', 'c',
   'a0000000-0000-0000-0000-000000000002', false, 'in_review');
insert into public.article_sources (article_id, "order", title, url, check_ok) values
  ('e0000000-0000-0000-0000-000000000013', 1, 'draft src', 'https://www.example.com/d', true),
  ('e0000000-0000-0000-0000-000000000014', 1, 'live src', 'https://www.example.com/l', true);
update public.articles set status = 'published', reviewer_id = 'a0000000-0000-0000-0000-000000000001', published_at = now()
  where slug = 'amy-live';

-- consultant cannot publish her own article
select tests.as_user('amy@test.local');
select throws_ok(
  $$ update public.articles set status = 'published', reviewer_id = 'a0000000-0000-0000-0000-000000000002'
     where slug = 'amy-review' $$,
  null, null, 'consultant cannot publish'
);

-- reviewer (admin, can_review_articles) publishes an in_review article
select tests.as_user('admin@test.local');
select lives_ok(
  $$ update public.articles set status = 'published', reviewer_id = 'a0000000-0000-0000-0000-000000000001'
     where slug = 'amy-review' $$,
  'reviewer can publish in_review'
);
select ok(
  (select published_at is not null and reviewer_id is not null from public.articles where slug = 'amy-review'),
  'published_at and reviewer_id are set'
);

-- AI-assisted article cannot be approved by its own author
select throws_ok(
  $$ update public.articles set status = 'published', reviewer_id = 'a0000000-0000-0000-0000-000000000001'
     where slug = 'admin-ai' $$,
  null, null, 'author of an ai_assisted article cannot self-approve'
);

-- draft cannot jump straight to published
select throws_ok(
  $$ update public.articles set status = 'published', reviewer_id = 'a0000000-0000-0000-0000-000000000001'
     where slug = 'amy-draft' $$,
  null, null, 'draft → published is not allowed'
);

-- anon only sees published articles and their sources
select tests.as_anon();
select results_eq(
  $$ select slug from public.articles order by slug $$,
  $$ values ('amy-live'), ('amy-review') $$,
  'anon sees only published articles'
);
select results_eq(
  $$ select url from public.article_sources $$,
  $$ values ('https://www.example.com/l') $$,
  'anon sees only sources of published articles'
);
select is(
  tests.visible_count($$ select * from public.articles where status <> 'published' $$), 0::bigint,
  'anon cannot see drafts or in_review'
);

select * from finish();
rollback;
