// Supabase Edge Function: game-command
// The only write path for gameplay. Verifies the caller's Supabase Auth token, requires the
// OPERATOR role (public.operators), runs the shared rules engine, and stores the event plus the
// public view in one transaction (public.append_game_event).
//
// Build the shared bundle first: `npm run build:edge` (creates ../_shared/game-server.js).
// SUPABASE_URL and the admin key are injected by Supabase at runtime: SUPABASE_SECRET_KEYS (new
// sb_secret_ keys, JSON) or the legacy SUPABASE_SERVICE_ROLE_KEY. Secret keys must never appear in
// frontend code, in Git, or in chat.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
// @ts-types="../_shared/game-server.d.ts"
import { createSupabaseAuth, createSupabaseRepository, handleHttpRequest, resolveAdminKey } from '../_shared/game-server.js';

const url = Deno.env.get('SUPABASE_URL');
if (!url) throw new Error('SUPABASE_URL is not available');
const adminKey = resolveAdminKey((name) => Deno.env.get(name));

const admin = createClient(url, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
const auth = createSupabaseAuth(admin);

const deps = {
  repo: createSupabaseRepository(admin),
  getUserId: auth.getUserId,
  isOperator: auth.isOperator,
  allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  now: () => Date.now(),
};

Deno.serve((req: Request) => handleHttpRequest(req, deps));
