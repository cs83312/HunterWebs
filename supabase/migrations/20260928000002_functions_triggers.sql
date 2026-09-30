-- 001-headhunter-platform: role helpers, business-rule triggers and the contact purge.
-- "Privileged" below means the service role, pg_cron or a migration/seed (anything but anon/authenticated).

-- ---------------------------------------------------------------------------
-- Role helpers used by RLS policies. SECURITY DEFINER so reading staff never recurses into staff's RLS.
-- ---------------------------------------------------------------------------
create function private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff s where s.user_id = auth.uid()) $$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'admin') $$;

-- The consultant row the signed-in user represents; null for admins and visitors.
create function private.current_consultant_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select s.consultant_id from public.staff s where s.user_id = auth.uid() and s.role = 'consultant' $$;

create function private.can_review(p_user_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff s where s.user_id = p_user_id and s.can_review_articles) $$;

-- ---------------------------------------------------------------------------
-- consultants: slug never changes; from the admin UI only `status` may change (the sheet owns the rest).
-- ---------------------------------------------------------------------------
create function private.consultants_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug then
    raise exception 'consultants.slug cannot be changed' using errcode = '23514';
  end if;
  if current_user in ('anon', 'authenticated')
     and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'only consultants.status can be changed here; other fields come from the sheet'
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger consultants_guard before update on public.consultants
  for each row execute function private.consultants_guard();

-- specialties: at most two levels.
create function private.specialties_depth() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.parent_id is not null
     and exists (select 1 from public.specialties p where p.id = new.parent_id and p.parent_id is not null) then
    raise exception 'specialties can be at most two levels deep' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger specialties_depth before insert or update on public.specialties
  for each row execute function private.specialties_depth();

-- ---------------------------------------------------------------------------
-- question_sets / questions: once a set leaves draft its content is frozen; only published → retired.
-- ---------------------------------------------------------------------------
create function private.question_sets_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'question set % is %, it cannot be deleted', old.id, old.status using errcode = '42501';
    end if;
    return old;
  end if;
  if old.status = 'draft' then
    return new;
  end if;
  if (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status')
     or not (new.status = old.status or (old.status = 'published' and new.status = 'retired')) then
    raise exception 'question set % is %; only published → retired is allowed', old.id, old.status
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger question_sets_guard before update or delete on public.question_sets
  for each row execute function private.question_sets_guard();

create function private.questions_guard() returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_status public.question_set_status;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    select s.status into v_status from public.question_sets s where s.id = old.set_id;
    if v_status <> 'draft' then
      raise exception 'questions of a % set cannot be modified', v_status using errcode = '42501';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  select s.status into v_status from public.question_sets s where s.id = new.set_id;
  -- Seeds and migrations may load a set that is already published; the admin UI may not.
  if v_status <> 'draft' and (tg_op = 'UPDATE' or current_user in ('anon', 'authenticated')) then
    raise exception 'questions of a % set cannot be modified', v_status using errcode = '42501';
  end if;
  return new;
end $$;

create trigger questions_guard before insert or update or delete on public.questions
  for each row execute function private.questions_guard();

-- ---------------------------------------------------------------------------
-- articles: state machine and publish rules (FR-021).
--   draft → in_review (≥1 source, all links checked OK) → published → archived; in_review → draft (rejected)
-- ---------------------------------------------------------------------------
create function private.articles_guard() returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_sources int;
  v_bad int;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if old.status::text || '>' || new.status::text not in
       ('draft>in_review', 'in_review>draft', 'in_review>published', 'published>archived') then
      raise exception 'article status % → % is not allowed', old.status, new.status using errcode = '23514';
    end if;
    if new.status = 'in_review' then
      select count(*), count(*) filter (where s.check_ok is not true)
        into v_sources, v_bad
        from public.article_sources s where s.article_id = new.id;
      if v_sources = 0 or v_bad > 0 then
        raise exception 'an article needs at least one source and every link must pass the check'
          using errcode = '23514';
      end if;
    end if;
  end if;

  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if new.reviewer_id is null or not private.can_review(new.reviewer_id) then
      raise exception 'reviewer_id must be a user with can_review_articles' using errcode = '42501';
    end if;
    if auth.uid() is not null and new.reviewer_id <> auth.uid() then
      raise exception 'reviewer_id must be the signed-in reviewer' using errcode = '42501';
    end if;
    if new.ai_assisted and new.reviewer_id = new.author_id then
      raise exception 'the author of an AI-assisted article cannot approve it' using errcode = '42501';
    end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end $$;

create trigger articles_guard before insert or update on public.articles
  for each row execute function private.articles_guard();

-- ---------------------------------------------------------------------------
-- private.contacts: consent must match the current terms; every create/delete is audited without PII.
-- ---------------------------------------------------------------------------
create function private.contacts_consent() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.consent_version is distinct from (select s.consent_version from public.site_settings s where s.id = 1) then
    raise exception 'consent_version must equal the current site_settings.consent_version' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger contacts_consent before insert on private.contacts
  for each row execute function private.contacts_consent();

create function private.contacts_audit() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into private.contact_audit (contact_id, action, actor) values (new.id, 'create', auth.uid());
    return new;
  end if;
  -- purge_expired_contacts sets private.audit_action = 'expire'; everything else is a manual delete.
  insert into private.contact_audit (contact_id, action, actor)
  values (old.id, coalesce(nullif(current_setting('private.audit_action', true), ''), 'delete'), auth.uid());
  return old;
end $$;

create trigger contacts_audit after insert or delete on private.contacts
  for each row execute function private.contacts_audit();

-- Deletes contacts whose last interaction is older than site_settings.contact_retention_days. Run daily by pg_cron.
create function private.purge_expired_contacts(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_days int;
  v_count int;
begin
  select s.contact_retention_days into v_days from public.site_settings s where s.id = 1;
  perform set_config('private.audit_action', 'expire', true);
  delete from private.contacts c
   where c.last_interaction_at < p_now - make_interval(days => coalesce(v_days, 730));
  get diagnostics v_count = row_count;
  perform set_config('private.audit_action', '', true);
  return v_count;
end $$;

-- ---------------------------------------------------------------------------
-- ai_suggestions: pending → confirmed | rejected only; confirming applies the suggestion (FR-029).
-- ---------------------------------------------------------------------------
create function private.ai_suggestions_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  if old.status <> 'pending' then
    raise exception 'ai suggestion is already %', old.status using errcode = '23514';
  end if;
  new.decided_at := coalesce(new.decided_at, now());
  new.decided_by := coalesce(new.decided_by, auth.uid());

  if new.status = 'confirmed' then
    if new.target = 'profile_item' then
      insert into public.profile_items (profile_id, kind, name, weight, source, source_ref)
      values (
        (new.payload ->> 'profile_id')::uuid,
        (new.payload ->> 'kind')::public.profile_item_kind,
        new.payload ->> 'name',
        coalesce((new.payload ->> 'weight')::numeric, 0),
        (new.payload ->> 'source')::public.profile_item_source,
        new.id::text
      );
    else
      update public.competency_profiles p
         set tw_code = coalesce(new.payload ->> 'tw_code', p.tw_code),
             onet_soc = coalesce(new.payload ->> 'onet_soc', p.onet_soc)
       where p.id = (new.payload ->> 'profile_id')::uuid;
    end if;
  end if;
  return new;
end $$;

create trigger ai_suggestions_guard before update on public.ai_suggestions
  for each row execute function private.ai_suggestions_guard();
