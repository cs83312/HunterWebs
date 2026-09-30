-- 001-headhunter-platform: grants and RLS policies — contracts/rls-policies.md.
-- The service role bypasses RLS; tables it alone writes simply have no write policy.

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;

-- site_settings: visitors and consultants only see the public columns.
revoke select, insert, delete, truncate, references, trigger on public.site_settings from anon, authenticated;
revoke update on public.site_settings from anon;
grant select (id, company_line_url, company_line_id, consent_version, consent_text)
  on public.site_settings to anon, authenticated;

-- aptitude_results: nobody reads rows; admins use analytics.aptitude_distribution.
revoke all on public.aptitude_results from anon, authenticated;

-- private: contacts and audit.
grant usage on schema private to authenticated, service_role;
revoke all on all tables in schema private from anon, authenticated;
grant all on all tables in schema private to service_role;
grant usage, select on all sequences in schema private to service_role;
grant select, delete on private.contacts to authenticated;
grant update (last_interaction_at) on private.contacts to authenticated;
grant select on private.contact_audit to authenticated;

revoke all on all functions in schema private from public;
alter default privileges in schema private revoke execute on functions from public;
grant execute on function private.is_staff(), private.is_admin(), private.current_consultant_id(),
  private.can_review(uuid) to authenticated, service_role;
grant execute on function private.purge_expired_contacts(timestamptz) to service_role;

-- analytics: only the service role touches tables; admins call the aggregate functions.
grant usage on schema analytics to authenticated, service_role;
revoke all on all tables in schema analytics from anon, authenticated;
grant all on all tables in schema analytics to service_role;
grant usage, select on all sequences in schema analytics to service_role;
alter default privileges in schema analytics revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t regclass;
begin
  foreach t in array array[
    'public.consultants', 'public.specialties', 'public.regions', 'public.consultant_specialties',
    'public.consultant_regions', 'public.staff', 'public.site_settings', 'public.question_sets',
    'public.questions', 'public.matching_config', 'public.assessments', 'public.assessment_recommendations',
    'public.aptitude_results', 'public.articles', 'public.article_sources', 'public.occupations_tw',
    'public.onet_occupations', 'public.onet_elements', 'public.competency_profiles', 'public.profile_items',
    'public.placement_cases', 'public.ai_suggestions', 'private.contacts', 'private.contact_audit',
    'analytics.events', 'analytics.daily_metrics'
  ]::regclass[] loop
    execute format('alter table %s enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Consultants and lists — write: service (sheet-sync); admin may change status only (trigger)
-- ---------------------------------------------------------------------------
create policy consultants_read_anon on public.consultants
  for select to anon using (status = 'active');
create policy consultants_read_auth on public.consultants
  for select to authenticated using (status = 'active' or private.is_staff());
create policy consultants_admin_update on public.consultants
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- Link rows follow the visibility of their consultant.
create policy consultant_specialties_read on public.consultant_specialties
  for select to anon, authenticated using (consultant_id in (select c.id from public.consultants c));
create policy consultant_regions_read on public.consultant_regions
  for select to anon, authenticated using (consultant_id in (select c.id from public.consultants c));

create policy specialties_read on public.specialties for select to anon, authenticated using (true);
create policy regions_read on public.regions for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- staff — consultant sees own row; admin everything
-- ---------------------------------------------------------------------------
create policy staff_read on public.staff
  for select to authenticated using (user_id = auth.uid() or private.is_admin());
create policy staff_admin_insert on public.staff
  for insert to authenticated with check (private.is_admin());
-- USING includes the own row so a consultant's self-edit fails loudly on WITH CHECK instead of silently.
create policy staff_admin_update on public.staff
  for update to authenticated using (user_id = auth.uid() or private.is_admin()) with check (private.is_admin());
create policy staff_admin_delete on public.staff
  for delete to authenticated using (private.is_admin());

-- ---------------------------------------------------------------------------
-- site_settings — columns limited by grants above
-- ---------------------------------------------------------------------------
create policy site_settings_read on public.site_settings for select to anon, authenticated using (true);
create policy site_settings_admin_update on public.site_settings
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- ---------------------------------------------------------------------------
-- Question sets — anon sees published only; admin writes (frozen after publish, trigger)
-- ---------------------------------------------------------------------------
create policy question_sets_read_anon on public.question_sets
  for select to anon using (status = 'published');
create policy question_sets_read_auth on public.question_sets
  for select to authenticated using (status = 'published' or private.is_staff());
create policy question_sets_admin on public.question_sets
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy questions_read on public.questions
  for select to anon, authenticated using (set_id in (select s.id from public.question_sets s));
create policy questions_admin on public.questions
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy matching_config_admin on public.matching_config
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- ---------------------------------------------------------------------------
-- Assessments and contacts — a consultant only sees what recommended them (FR-014a)
-- ---------------------------------------------------------------------------
create policy assessment_recommendations_read on public.assessment_recommendations
  for select to authenticated
  using (consultant_id = private.current_consultant_id() or private.is_admin());

create policy assessments_read on public.assessments
  for select to authenticated
  using (
    private.is_admin()
    or exists (
      select 1 from public.assessment_recommendations r
      where r.assessment_id = assessments.id and r.consultant_id = private.current_consultant_id()
    )
  );

create policy contacts_read on private.contacts
  for select to authenticated
  using (
    private.is_admin()
    or exists (
      select 1 from public.assessment_recommendations r
      where r.assessment_id = contacts.assessment_id and r.consultant_id = private.current_consultant_id()
    )
  );
-- Column grant limits this to last_interaction_at.
create policy contacts_touch on private.contacts
  for update to authenticated
  using (
    private.is_admin()
    or exists (
      select 1 from public.assessment_recommendations r
      where r.assessment_id = contacts.assessment_id and r.consultant_id = private.current_consultant_id()
    )
  )
  with check (
    private.is_admin()
    or exists (
      select 1 from public.assessment_recommendations r
      where r.assessment_id = contacts.assessment_id and r.consultant_id = private.current_consultant_id()
    )
  );
create policy contacts_admin_delete on private.contacts
  for delete to authenticated using (private.is_admin());

create policy contact_audit_admin_read on private.contact_audit
  for select to authenticated using (private.is_admin());

-- aptitude_results: no policies (and no grants) — service writes, aggregate function reads.

-- ---------------------------------------------------------------------------
-- Articles — consultants edit their own draft / in_review; reviewers publish (trigger enforces rules)
-- ---------------------------------------------------------------------------
create policy articles_read_anon on public.articles
  for select to anon using (status = 'published');
create policy articles_read_auth on public.articles
  for select to authenticated
  using (
    status = 'published' or author_id = auth.uid() or private.is_admin()
    or (status = 'in_review' and private.can_review(auth.uid()))
  );
create policy articles_insert on public.articles
  for insert to authenticated
  with check (
    private.is_admin()
    or (author_id = auth.uid() and status in ('draft', 'in_review') and private.is_staff())
  );
create policy articles_update on public.articles
  for update to authenticated
  using (
    private.is_admin()
    or (author_id = auth.uid() and status in ('draft', 'in_review'))
    or (status = 'in_review' and private.can_review(auth.uid()))
  )
  with check (
    private.is_admin()
    or (author_id = auth.uid() and status in ('draft', 'in_review'))
    or (status in ('in_review', 'published') and private.can_review(auth.uid()))
  );
create policy articles_delete on public.articles
  for delete to authenticated
  using (private.is_admin() or (author_id = auth.uid() and status = 'draft'));

-- Sources follow the visibility of their article.
create policy article_sources_read on public.article_sources
  for select to anon, authenticated using (article_id in (select a.id from public.articles a));
create policy article_sources_write on public.article_sources
  for all to authenticated
  using (
    exists (
      select 1 from public.articles a
      where a.id = article_sources.article_id
        and (private.is_admin() or (a.author_id = auth.uid() and a.status in ('draft', 'in_review')))
    )
  )
  with check (
    exists (
      select 1 from public.articles a
      where a.id = article_sources.article_id
        and (private.is_admin() or (a.author_id = auth.uid() and a.status in ('draft', 'in_review')))
    )
  );

-- ---------------------------------------------------------------------------
-- Competency database — staff read, admin write; ai_suggestions inserted by service, decided by admin
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'occupations_tw', 'onet_occupations', 'onet_elements', 'competency_profiles',
    'profile_items', 'placement_cases', 'ai_suggestions'
  ] loop
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.is_staff())', t || '_read', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (private.is_admin()) with check (private.is_admin())',
      t || '_admin', t);
  end loop;
end $$;

-- analytics.events / daily_metrics: no policies — service role only.
