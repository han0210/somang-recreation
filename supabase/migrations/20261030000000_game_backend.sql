-- Somang Salvation Train — game backend (O2)
--
-- Security model (docs/ARCHITECTURE.md Section 14):
-- * The operator is an authenticated user listed in public.operators (OPERATOR role).
--   Participants and the public display never get this role.
-- * Private data (question answers, Stage 3 script, event history) is readable only by operators.
-- * Nobody writes game tables directly. Every gameplay change goes through the
--   `game-command` Edge Function, which runs the shared rules engine with the service role
--   and calls append_game_event() (service role only).
-- * The public display reads only public_states (the engine's PublicView) and receives
--   updates through Realtime.

-- ───────────────────────── Operator role ─────────────────────────

create table public.operators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.operators is 'Accounts with the OPERATOR role. Rows are added manually in the SQL editor.';

-- Security definer so policies can check membership without exposing the table.
create or replace function public.is_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.operators where user_id = auth.uid());
$$;

-- ───────────────────────── Sessions and content ─────────────────────────

create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
-- At most one active session (the display connects to it by default).
create unique index game_sessions_one_active on public.game_sessions (is_active) where is_active;

create table public.game_content (
  session_id uuid primary key references public.game_sessions (id) on delete cascade,
  -- GameContext JSON: participants, questions (with answers), stages, config, escape script
  content jsonb not null,
  updated_at timestamptz not null default now()
);
comment on table public.game_content is 'PRIVATE: contains answers. Operators and the service role only.';

-- ───────────────────────── Event log and public state ─────────────────────────

create table public.game_events (
  session_id uuid not null references public.game_sessions (id) on delete cascade,
  seq integer not null check (seq > 0),
  command_id text check (command_id is null or char_length(command_id) between 1 and 100),
  type text not null,
  body jsonb not null, -- full GameEvent as recorded by the engine
  actor uuid references auth.users (id),
  created_at timestamptz not null default now(),
  primary key (session_id, seq) -- concurrent writers cannot both take the same seq
);
-- Idempotency: a commandId is applied at most once per session.
create unique index game_events_command_id on public.game_events (session_id, command_id)
  where command_id is not null;

create table public.public_states (
  session_id uuid primary key references public.game_sessions (id) on delete cascade,
  seq integer not null default 0,
  view jsonb not null, -- engine PublicView: never contains unrevealed answers
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.operators enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_content enable row level security;
alter table public.game_events enable row level security;
alter table public.public_states enable row level security;

create policy operators_read_self on public.operators
  for select to authenticated using (user_id = auth.uid());

create policy sessions_read_all on public.game_sessions
  for select to anon, authenticated using (true);

create policy content_read_operator on public.game_content
  for select to authenticated using (public.is_operator());

create policy events_read_operator on public.game_events
  for select to authenticated using (public.is_operator());

create policy public_states_read_all on public.public_states
  for select to anon, authenticated using (true);

-- No insert/update/delete policies: with RLS enabled, client writes are denied.
-- Table privileges are narrowed as well (defense in depth against default grants).
revoke all on public.operators, public.game_sessions, public.game_content, public.game_events, public.public_states
  from anon, authenticated;
grant select on public.game_sessions, public.public_states to anon, authenticated;
grant select on public.operators, public.game_content, public.game_events to authenticated;

-- ───────────────────────── Server-only write functions ─────────────────────────

-- Appends one validated event and publishes the new public view in one transaction.
-- A duplicate seq or commandId raises unique_violation (23505); the Edge Function then
-- reloads the log and lets the engine resolve it (retry or idempotent duplicate).
create or replace function public.append_game_event(
  p_session uuid,
  p_seq integer,
  p_command_id text,
  p_type text,
  p_body jsonb,
  p_actor uuid,
  p_view jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.game_events (session_id, seq, command_id, type, body, actor)
  values (p_session, p_seq, p_command_id, p_type, p_body, p_actor);

  insert into public.public_states (session_id, seq, view, updated_at)
  values (p_session, p_seq, p_view, now())
  on conflict (session_id) do update
    set seq = excluded.seq, view = excluded.view, updated_at = excluded.updated_at
    where public.public_states.seq < excluded.seq;
end;
$$;

-- Clears a session's event log and publishes the initial public view (operator "reset").
create or replace function public.reset_game_session(p_session uuid, p_view jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.game_events where session_id = p_session;
  insert into public.public_states (session_id, seq, view, updated_at)
  values (p_session, 0, p_view, now())
  on conflict (session_id) do update set seq = 0, view = excluded.view, updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.append_game_event(uuid, integer, text, text, jsonb, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.reset_game_session(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.append_game_event(uuid, integer, text, text, jsonb, uuid, jsonb) to service_role;
grant execute on function public.reset_game_session(uuid, jsonb) to service_role;

revoke all on function public.is_operator() from public, anon;
grant execute on function public.is_operator() to authenticated, service_role;

-- ───────────────────────── Realtime ─────────────────────────

-- Display: public_states (readable by anyone). Operator tabs: game_events (RLS limits to operators).
alter publication supabase_realtime add table public.public_states;
alter publication supabase_realtime add table public.game_events;
