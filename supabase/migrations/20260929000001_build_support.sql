-- 001-headhunter-platform: support for the static build, sheet-sync photos and nightly housekeeping.

-- ---------------------------------------------------------------------------
-- Articles: drafts may be incomplete; the four sections are required once an article leaves draft
-- (/api/articles/:id/submit reports the empty ones as 422 incomplete_article).
-- ---------------------------------------------------------------------------
alter table public.articles
  drop constraint articles_background_md_check,
  drop constraint articles_summary_md_check,
  drop constraint articles_analysis_md_check,
  drop constraint articles_conclusion_md_check,
  add constraint articles_sections_complete check (
    status = 'draft'
    or (btrim(background_md) <> '' and btrim(summary_md) <> '' and btrim(analysis_md) <> '' and btrim(conclusion_md) <> '')
  );

-- ---------------------------------------------------------------------------
-- Paused consultants for the static build: their shared links still get a page that says
-- 「此顧問目前暫停服務」 (edge case). Only slug and name leave the table.
-- ---------------------------------------------------------------------------
create function public.paused_consultants()
returns table (slug text, name text)
language sql stable security definer set search_path = ''
as $$ select c.slug, c.name from public.consultants c where c.status = 'paused' order by c.slug $$;

revoke all on function public.paused_consultants() from public;
grant execute on function public.paused_consultants() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Consultant photos (T093): public read; only sheet-sync (service key) writes.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('consultant-photos', 'consultant-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Database size for the nightly usage check (T118, research R1: warn at 70% of the free 500 MB).
-- ---------------------------------------------------------------------------
create function public.database_size_bytes() returns bigint
language sql stable security definer set search_path = ''
as $$ select pg_catalog.pg_database_size(pg_catalog.current_database()) $$;

revoke all on function public.database_size_bytes() from public, anon, authenticated;
grant execute on function public.database_size_bytes() to service_role;
