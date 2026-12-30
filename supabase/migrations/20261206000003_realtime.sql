-- Live teacher dashboard: stream team, session and event changes.
-- Realtime respects RLS, so teachers only receive their own sessions' rows.
-- Student devices sync through server routes and broadcast channels instead.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.sessions, public.teams, public.events;
  end if;
end $$;
