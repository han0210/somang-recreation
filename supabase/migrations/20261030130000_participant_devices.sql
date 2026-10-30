-- Somang Salvation Train — QR participant boarding (O5)
--
-- Participants have no Supabase Auth account. The participant-join Edge Function (service role)
-- issues a random device token after a server-side name match and stores only its SHA-256 hash.
-- One active device per participant; the operator can revoke a link (game-command "release").

create table public.participant_devices (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions (id) on delete cascade,
  participant_id text not null,
  token_hash text not null unique check (char_length(token_hash) = 64),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
comment on table public.participant_devices is 'Participant phone links. Token hashes only; never the token itself.';

-- One active device per participant per session (also blocks concurrent double registration)
create unique index participant_devices_one_active
  on public.participant_devices (session_id, participant_id) where revoked_at is null;

alter table public.participant_devices enable row level security;

-- Operators can see which participants have a connected phone (no write policies for clients)
create policy participant_devices_read_operator on public.participant_devices
  for select to authenticated using (public.is_operator());

revoke all on public.participant_devices from anon, authenticated;
grant select on public.participant_devices to authenticated;
-- The Edge Functions insert links and revoke them (update revoked_at); never delete
-- (revoke first: projects with auto-expose grant ALL by default)
revoke all on public.participant_devices from service_role;
grant select, insert, update on public.participant_devices to service_role;

-- A session reset also clears its device links (rehearsal → event)
create or replace function public.reset_game_session(p_session uuid, p_view jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.game_events where session_id = p_session;
  delete from public.participant_devices where session_id = p_session;
  insert into public.public_states (session_id, seq, view, updated_at)
  values (p_session, 0, p_view, now())
  on conflict (session_id) do update set seq = 0, view = excluded.view, updated_at = excluded.updated_at;
end;
$$;

alter publication supabase_realtime add table public.participant_devices;
