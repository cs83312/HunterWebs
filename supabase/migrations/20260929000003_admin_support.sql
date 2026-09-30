-- 001-headhunter-platform: names for article bylines, rejection notes, and admin-only site status.

-- Display name for staff without a consultant card (e.g. the admin/editor), used in article bylines.
alter table public.staff add column display_name text check (display_name is null or char_length(display_name) <= 40);
update public.staff set display_name = 'HunterWebs 編輯部' where role = 'admin' and display_name is null;

-- Reason given when a reviewer sends an article back to draft (data-model articles: 退回（附原因）).
alter table public.articles add column review_note text check (review_note is null or char_length(review_note) <= 500);

-- Author / reviewer names of published articles only (FR-021 label「AI 協作撰寫、經 ○○ 審閱」).
-- Visitors cannot read staff; this exposes names and nothing else.
create function public.published_article_people()
returns table (article_id uuid, author_name text, reviewer_name text)
language sql stable security definer set search_path = ''
as $$
  select a.id,
         coalesce(ac.name, au.display_name, 'HunterWebs 編輯部'),
         coalesce(rc.name, ru.display_name, 'HunterWebs 編輯部')
  from public.articles a
  join public.staff au on au.user_id = a.author_id
  left join public.consultants ac on ac.id = au.consultant_id
  left join public.staff ru on ru.user_id = a.reviewer_id
  left join public.consultants rc on rc.id = ru.consultant_id
  where a.status = 'published'
$$;

revoke all on function public.published_article_people() from public;
grant execute on function public.published_article_people() to anon, authenticated;

-- Staff names for the admin UI (reviewer pickers, bylines of drafts). Staff only.
create function public.staff_directory()
returns table (user_id uuid, role public.staff_role, name text, can_review_articles boolean)
language sql stable security definer set search_path = ''
as $$
  select s.user_id, s.role, coalesce(c.name, s.display_name, 'HunterWebs 編輯部'), s.can_review_articles
  from public.staff s left join public.consultants c on c.id = s.consultant_id
  where private.is_staff()
  order by 3
$$;

revoke all on function public.staff_directory() from public;
grant execute on function public.staff_directory() to authenticated;

-- Non-public site_settings (usage warning, retention, masking threshold) for admins.
create function public.admin_site_status()
returns table (usage jsonb, contact_retention_days int, small_cell_threshold int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query select s.usage, s.contact_retention_days, s.small_cell_threshold from public.site_settings s where s.id = 1;
end $$;

revoke all on function public.admin_site_status() from public;
grant execute on function public.admin_site_status() to authenticated;
