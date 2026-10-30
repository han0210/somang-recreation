-- Somang Salvation Train — explicit read privileges for the Edge Function (service role)
--
-- The game-command function reads operators, content, events, and sessions with the service role.
-- Projects created without "automatically expose new tables" do not grant table privileges by
-- default, so the function failed with HTTP 500 (stage isOperator/loadContent/loadEvents, 42501).
-- Least privilege: SELECT only. All writes still go through the security-definer functions
-- append_game_event() and reset_game_session(), which only the service role may execute.
grant usage on schema public to service_role;
grant select on
  public.operators,
  public.game_sessions,
  public.game_content,
  public.game_events,
  public.public_states
to service_role;
