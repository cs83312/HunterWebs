-- 001-headhunter-platform: nightly aggregation of analytics.events into analytics.daily_metrics (US6, FR-023).
-- One Asia/Taipei business day per call; re-running a day replaces its rows (idempotent).

create function analytics.aggregate_day(p_day date) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_from timestamptz := (p_day::timestamp at time zone 'Asia/Taipei');
  v_to timestamptz := ((p_day + 1)::timestamp at time zone 'Asia/Taipei');
  v_count int;
begin
  delete from analytics.daily_metrics m where m.day = p_day;

  with e as (
    select * from analytics.events ev where ev.ts >= v_from and ev.ts < v_to
  ),
  counted as (
    -- visits = distinct sessions with a page view; every other metric counts events.
    select 'visits' as metric, 'all' as dim_key, 'all' as dim_value, count(distinct session_id) as value
      from e where type = 'page_view'
    union all
    select type, 'all', 'all', count(*)
      from e where type in ('assessment_start', 'assessment_complete', 'aptitude_start', 'aptitude_complete',
                            'booking_click', 'article_view', 'cta_click')
      group by type
    -- Campaign attribution (first touch, US6-2)
    union all
    select 'visits', 'campaign', utm_campaign, count(distinct session_id)
      from e where type = 'page_view' and utm_campaign is not null group by utm_campaign
    union all
    select type, 'campaign', utm_campaign, count(*)
      from e where utm_campaign is not null
        and type in ('assessment_start', 'assessment_complete', 'booking_click')
      group by type, utm_campaign
    -- Traffic sources without a campaign
    union all
    select 'visits', 'referrer', referrer_host, count(distinct session_id)
      from e where type = 'page_view' and referrer_host is not null and utm_campaign is null group by referrer_host
    -- Per consultant bookings and per article views
    union all
    select 'booking_click', 'consultant', props ->> 'consultant', count(*)
      from e where type = 'booking_click' group by props ->> 'consultant'
    union all
    select 'article_view', 'article', props ->> 'article', count(*)
      from e where type = 'article_view' group by props ->> 'article'
  )
  insert into analytics.daily_metrics (day, metric, dim_key, dim_value, value)
  select p_day, metric, dim_key, dim_value, value::int from counted where dim_value is not null and value > 0;

  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function analytics.aggregate_day(date) from public, anon, authenticated;
grant execute on function analytics.aggregate_day(date) to service_role;

-- Campaign breakdown for the admin dashboard (US6-1, US6-2).
create function analytics.campaign_summary(p_from date, p_to date)
returns table (campaign text, visits bigint, assessment_start bigint, assessment_complete bigint, booking_click bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics.assert_admin();
  return query
    select m.dim_value,
           coalesce(sum(m.value) filter (where m.metric = 'visits'), 0)::bigint,
           coalesce(sum(m.value) filter (where m.metric = 'assessment_start'), 0)::bigint,
           coalesce(sum(m.value) filter (where m.metric = 'assessment_complete'), 0)::bigint,
           coalesce(sum(m.value) filter (where m.metric = 'booking_click'), 0)::bigint
    from analytics.daily_metrics m
    where m.day between p_from and p_to and m.dim_key = 'campaign'
    group by m.dim_value
    order by 5 desc, 1;
end $$;

-- Per-dimension breakdown (consultant bookings, article views, referrers) for the dashboard.
create function analytics.dimension_summary(p_from date, p_to date, p_dim_key text, p_metric text)
returns table (dim_value text, value bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics.assert_admin();
  return query
    select m.dim_value, sum(m.value)::bigint
    from analytics.daily_metrics m
    where m.day between p_from and p_to and m.dim_key = p_dim_key and m.metric = p_metric
    group by m.dim_value
    order by 2 desc, 1;
end $$;

revoke all on function analytics.campaign_summary(date, date), analytics.dimension_summary(date, date, text, text) from public;
grant execute on function analytics.campaign_summary(date, date), analytics.dimension_summary(date, date, text, text)
  to authenticated, service_role;
