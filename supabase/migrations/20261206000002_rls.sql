-- Misconceptive · Row Level Security on every table.
--
-- Model:
--   * Teachers (authenticated) see and change only their own classes,
--     sessions, teams and results.
--   * The misconception bank and published library cases are readable by
--     every signed in teacher; only admins change them.
--   * Students have NO direct table access (no anon policies at all).
--     Every student read and write goes through server routes that use the
--     service role and return redacted data.

alter table public.teachers       enable row level security;
alter table public.admins         enable row level security;
alter table public.classes        enable row level security;
alter table public.topics         enable row level security;
alter table public.misconceptions enable row level security;
alter table public.cases          enable row level security;
alter table public.sessions       enable row level security;
alter table public.teams          enable row level security;
alter table public.events         enable row level security;
alter table public.accusations    enable row level security;
alter table public.checks         enable row level security;
alter table public.check_answers  enable row level security;

-- Belt and braces: anon gets nothing, even if a policy is added by mistake.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- Helpers (security definer so they can look across tables without
-- recursive RLS; search_path pinned) -----------------------------------------

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function public.owns_class(p_class_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes where id = p_class_id and teacher_id = auth.uid());
$$;

create function public.owns_session(p_session_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.sessions s
    join public.classes c on c.id = s.class_id
    where s.id = p_session_id and c.teacher_id = auth.uid()
  );
$$;

create function public.owns_team(p_team_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teams t
    join public.sessions s on s.id = t.session_id
    join public.classes c on c.id = s.class_id
    where t.id = p_team_id and c.teacher_id = auth.uid()
  );
$$;

create function public.can_read_case(p_case_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cases
    where id = p_case_id
      and ((is_library and status = 'published') or created_by = auth.uid() or public.is_admin())
  );
$$;

revoke execute on function public.is_admin, public.owns_class, public.owns_session, public.owns_team, public.can_read_case from anon;

-- teachers ---------------------------------------------------------------------
create policy teachers_select_self on public.teachers for select to authenticated using (id = auth.uid());
create policy teachers_insert_self on public.teachers for insert to authenticated with check (id = auth.uid());
create policy teachers_update_self on public.teachers for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- admins (read own row only; managed by service role) ----------------------------
create policy admins_select_self on public.admins for select to authenticated using (user_id = auth.uid());

-- classes ------------------------------------------------------------------------
create policy classes_owner_all on public.classes for all to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

-- topics and misconceptions (bank) ------------------------------------------------
create policy topics_read on public.topics for select to authenticated using (true);
create policy topics_admin_write on public.topics for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy misconceptions_read on public.misconceptions for select to authenticated using (true);
create policy misconceptions_admin_write on public.misconceptions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- cases ----------------------------------------------------------------------------
create policy cases_read on public.cases for select to authenticated
  using ((is_library and status = 'published') or created_by = auth.uid() or public.is_admin());
create policy cases_insert_own on public.cases for insert to authenticated
  with check ((created_by = auth.uid() and is_library = false) or public.is_admin());
create policy cases_update_own on public.cases for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check ((created_by = auth.uid() and is_library = false) or public.is_admin());
create policy cases_delete_own_draft on public.cases for delete to authenticated
  using ((created_by = auth.uid() and status = 'draft') or public.is_admin());

-- sessions ---------------------------------------------------------------------------
create policy sessions_owner_all on public.sessions for all to authenticated
  using (public.owns_class(class_id))
  with check (public.owns_class(class_id) and public.can_read_case(case_id));

-- teams: teacher can see, rename or remove teams in their sessions; students
-- are created by the server only.
create policy teams_owner_select on public.teams for select to authenticated using (public.owns_session(session_id));
create policy teams_owner_update on public.teams for update to authenticated
  using (public.owns_session(session_id)) with check (public.owns_session(session_id));
create policy teams_owner_delete on public.teams for delete to authenticated using (public.owns_session(session_id));

-- events: append only log, written by the server. Teachers read.
create policy events_owner_select on public.events for select to authenticated using (public.owns_team(team_id));

-- accusations: teachers read, and may only set teacher_override.
create policy accusations_owner_select on public.accusations for select to authenticated using (public.owns_team(team_id));
create policy accusations_owner_override on public.accusations for update to authenticated
  using (public.owns_team(team_id)) with check (public.owns_team(team_id));
revoke update on public.accusations from authenticated;
grant update (teacher_override) on public.accusations to authenticated;

-- checks ---------------------------------------------------------------------------
create policy checks_read on public.checks for select to authenticated using (public.can_read_case(case_id));
create policy checks_write on public.checks for all to authenticated
  using (public.is_admin() or exists (select 1 from public.cases c where c.id = case_id and c.created_by = auth.uid()))
  with check (public.is_admin() or exists (select 1 from public.cases c where c.id = case_id and c.created_by = auth.uid()));

create policy check_answers_owner_select on public.check_answers for select to authenticated using (public.owns_team(team_id));

-- Events are append only for everyone except the service role.
revoke update, delete on public.events from authenticated;
