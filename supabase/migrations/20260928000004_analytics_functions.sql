-- 001-headhunter-platform: admin-only aggregate functions (FR-024, SC-008).
-- SECURITY DEFINER so admins read aggregates without any grant on the underlying rows.
-- None of them returns visitor_id or session_id.

create function analytics.assert_admin() returns void
language plpgsql stable set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
end $$;

-- Totals per metric over [p_from, p_to] from daily_metrics (dim_key = 'all').
create function analytics.dashboard_summary(p_from date, p_to date)
returns table (metric text, value bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics.assert_admin();
  return query
    select m.metric, sum(m.value)::bigint
    from analytics.daily_metrics m
    where m.day between p_from and p_to and m.dim_key = 'all'
    group by m.metric
    order by m.metric;
end $$;

-- Most viewed paths over [p_from, p_to].
create function analytics.top_paths(p_from date, p_to date, p_limit int)
returns table (path text, views bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform analytics.assert_admin();
  return query
    select e.path, count(*)::bigint
    from analytics.events e
    where e.type = 'page_view' and e.ts >= p_from and e.ts < p_to + 1
    group by e.path
    order by 2 desc, 1
    limit greatest(p_limit, 0);
end $$;

-- Results per dominant trait dimension over [p_from, p_to]; counts under site_settings.small_cell_threshold are null.
create function analytics.aptitude_distribution(p_from date, p_to date)
returns table (dimension text, count bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_threshold int;
begin
  perform analytics.assert_admin();
  select s.small_cell_threshold into v_threshold from public.site_settings s where s.id = 1;
  return query
    select d.top, case when d.n < coalesce(v_threshold, 5) then null else d.n end
    from (
      select t.top, count(*)::bigint as n
      from public.aptitude_results r
      cross join lateral (
        select k.key as top
        from jsonb_each(r.scores) k
        order by (k.value #>> '{}')::numeric desc, k.key
        limit 1
      ) t
      where r.created_at between p_from and p_to
      group by t.top
    ) d
    order by d.top;
end $$;

revoke all on function analytics.assert_admin(), analytics.dashboard_summary(date, date),
  analytics.top_paths(date, date, int), analytics.aptitude_distribution(date, date) from public;
grant execute on function analytics.dashboard_summary(date, date), analytics.top_paths(date, date, int),
  analytics.aptitude_distribution(date, date) to authenticated, service_role;
