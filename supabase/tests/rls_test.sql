-- TEST ONLY: verifies RLS, privileges, idempotency constraints, and server-only functions.
-- Run with scripts/test-db.sh (local PostgreSQL, Supabase stub). Any failed check raises an error.
\set ON_ERROR_STOP on
set client_min_messages = warning;

create schema t;
grant usage on schema t to anon, authenticated, service_role;
-- expect_error: run SQL as the current role and require a specific SQLSTATE
create function t.expect_error(label text, stmt text, code text) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'FAIL % : expected % but statement succeeded', label, code;
exception when others then
  if sqlstate <> code then raise exception 'FAIL % : expected % got % (%)', label, code, sqlstate, sqlerrm; end if;
end $$;
create function t.expect_count(label text, stmt text, expected bigint) returns void language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', stmt) into n;
  if n <> expected then raise exception 'FAIL % : expected % rows got %', label, expected, n; end if;
end $$;
grant execute on all functions in schema t to anon, authenticated, service_role;

-- Seed (as superuser)
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.operators values ('00000000-0000-0000-0000-00000000000a');
insert into public.game_sessions (id, title, is_active) values ('11111111-1111-1111-1111-111111111111', 'test', true);
insert into public.game_content values ('11111111-1111-1111-1111-111111111111', '{"questions":[{"answer":"SECRET-ANSWER"}]}');
insert into public.public_states (session_id, seq, view) values ('11111111-1111-1111-1111-111111111111', 0, '{"phase":"lobby"}');

-- ── anon (public display, participant phones) ──
set role anon;
select t.expect_count('anon reads public state', 'select * from public.public_states', 1);
select t.expect_count('anon reads sessions', 'select * from public.game_sessions', 1);
select t.expect_error('anon content', 'select * from public.game_content', '42501');
select t.expect_error('anon events', 'select * from public.game_events', '42501');
select t.expect_error('anon operators', 'select * from public.operators', '42501');
select t.expect_error('anon writes public state', $q$update public.public_states set view = '{}'$q$, '42501');
select t.expect_error('anon inserts event', $q$insert into public.game_events (session_id, seq, type, body) values ('11111111-1111-1111-1111-111111111111', 1, 'X', '{}')$q$, '42501');
select t.expect_error('anon append fn', $q$select public.append_game_event('11111111-1111-1111-1111-111111111111', 1, 'c', 'X', '{}', null, '{}')$q$, '42501');
select t.expect_error('anon reset fn', $q$select public.reset_game_session('11111111-1111-1111-1111-111111111111', '{}')$q$, '42501');
select t.expect_error('anon is_operator', 'select public.is_operator()', '42501');
reset role;

-- ── authenticated, not an operator ──
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.expect_count('non-operator content hidden', 'select * from public.game_content', 0);
select t.expect_count('non-operator events hidden', 'select * from public.game_events', 0);
select t.expect_count('non-operator sees no operator rows', 'select * from public.operators', 0);
select t.expect_count('non-operator is_operator false', 'select 1 where public.is_operator()', 0);
select t.expect_error('non-operator inserts content', $q$insert into public.game_content values ('11111111-1111-1111-1111-111111111111', '{}')$q$, '42501');
select t.expect_error('non-operator joins operators', $q$insert into public.operators values ('00000000-0000-0000-0000-00000000000b')$q$, '42501');
select t.expect_error('non-operator append fn', $q$select public.append_game_event('11111111-1111-1111-1111-111111111111', 1, 'c', 'X', '{}', null, '{}')$q$, '42501');
reset role;

-- ── authenticated operator ──
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.expect_count('operator reads content', 'select * from public.game_content', 1);
select t.expect_count('operator is_operator true', 'select 1 where public.is_operator()', 1);
select t.expect_error('operator cannot write events directly', $q$insert into public.game_events (session_id, seq, type, body) values ('11111111-1111-1111-1111-111111111111', 1, 'X', '{}')$q$, '42501');
select t.expect_error('operator cannot write public state directly', $q$update public.public_states set view = '{}'$q$, '42501');
select t.expect_error('operator cannot edit content directly', $q$update public.game_content set content = '{}'$q$, '42501');
select t.expect_error('operator cannot call append fn', $q$select public.append_game_event('11111111-1111-1111-1111-111111111111', 1, 'c', 'X', '{}', null, '{}')$q$, '42501');
reset role;

-- ── service role (Edge Function) ──
set role service_role;
-- The function reads these tables (isOperator, loadContent, loadEvents); must work in strict mode too
select t.expect_count('service role reads operators', 'select * from public.operators', 1);
select t.expect_count('service role reads content', 'select * from public.game_content', 1);
select t.expect_count('service role reads events', 'select * from public.game_events', 0);
select t.expect_count('service role reads sessions', 'select * from public.game_sessions', 1);
select public.append_game_event('11111111-1111-1111-1111-111111111111', 1, 'cmd-1', 'START_GAME', '{"seq":1}', '00000000-0000-0000-0000-00000000000a', '{"phase":"playing"}');
select t.expect_error('duplicate seq rejected', $q$select public.append_game_event('11111111-1111-1111-1111-111111111111', 1, 'cmd-2', 'X', '{}', null, '{}')$q$, '23505');
select t.expect_error('duplicate commandId rejected', $q$select public.append_game_event('11111111-1111-1111-1111-111111111111', 2, 'cmd-1', 'X', '{}', null, '{}')$q$, '23505');
select t.expect_count('failed append left no event', 'select * from public.game_events', 1);
select t.expect_count('public state advanced', $q$select * from public.public_states where seq = 1 and view->>'phase' = 'playing'$q$, 1);
select public.append_game_event('11111111-1111-1111-1111-111111111111', 2, null, 'X', '{"seq":2}', null, '{"phase":"two"}');
select t.expect_count('null commandIds allowed', 'select * from public.game_events', 2);
select public.reset_game_session('11111111-1111-1111-1111-111111111111', '{"phase":"lobby"}');
select t.expect_count('reset clears events', 'select * from public.game_events', 0);
select t.expect_count('reset publishes initial view', $q$select * from public.public_states where seq = 0 and view->>'phase' = 'lobby'$q$, 1);
reset role;

-- ── participant devices (QR boarding) ──
set role anon;
select t.expect_error('anon reads devices', 'select * from public.participant_devices', '42501');
select t.expect_error('anon inserts device', $q$insert into public.participant_devices (session_id, participant_id, token_hash) values ('11111111-1111-1111-1111-111111111111', 'p1', repeat('a', 64))$q$, '42501');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select t.expect_count('non-operator sees no devices', 'select * from public.participant_devices', 0);
select t.expect_error('non-operator inserts device', $q$insert into public.participant_devices (session_id, participant_id, token_hash) values ('11111111-1111-1111-1111-111111111111', 'p1', repeat('a', 64))$q$, '42501');
reset role;
set role service_role;
insert into public.participant_devices (session_id, participant_id, token_hash) values ('11111111-1111-1111-1111-111111111111', 'p1', repeat('a', 64));
select t.expect_error('second active device rejected', $q$insert into public.participant_devices (session_id, participant_id, token_hash) values ('11111111-1111-1111-1111-111111111111', 'p1', repeat('b', 64))$q$, '23505');
select t.expect_error('token hash format enforced', $q$insert into public.participant_devices (session_id, participant_id, token_hash) values ('11111111-1111-1111-1111-111111111111', 'p2', 'short')$q$, '23514');
update public.participant_devices set revoked_at = now() where participant_id = 'p1';
insert into public.participant_devices (session_id, participant_id, token_hash) values ('11111111-1111-1111-1111-111111111111', 'p1', repeat('b', 64));
select t.expect_count('re-link after operator release', 'select * from public.participant_devices where revoked_at is null', 1);
select t.expect_error('service role cannot delete devices', 'delete from public.participant_devices', '42501');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select t.expect_count('operator sees devices', 'select * from public.participant_devices', 2);
select t.expect_error('operator cannot write devices', $q$update public.participant_devices set revoked_at = now()$q$, '42501');
reset role;
set role service_role;
select public.reset_game_session('11111111-1111-1111-1111-111111111111', '{"phase":"lobby"}');
select t.expect_count('reset clears device links', 'select * from public.participant_devices', 0);
reset role;

-- ── realtime publication ──
select t.expect_count('realtime tables', $q$select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('public_states','game_events')$q$, 2);
select t.expect_count('private tables not published', $q$select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('game_content','operators')$q$, 0);
select t.expect_count('device links published for operators', $q$select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'participant_devices'$q$, 1);

\echo 'ALL RLS CHECKS PASSED'
