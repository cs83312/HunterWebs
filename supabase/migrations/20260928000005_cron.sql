-- 001-headhunter-platform: daily contact purge via pg_cron (data-model private.contacts).
-- Skipped with a notice where pg_cron is unavailable, so local stacks without it still migrate.

do $outer$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'purge-expired-contacts',
    '15 19 * * *', -- 03:15 Asia/Taipei
    $job$select private.purge_expired_contacts(now())$job$
  );
exception when others then
  raise notice 'pg_cron not scheduled: %', sqlerrm;
end $outer$;
