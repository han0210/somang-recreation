// Supabase Edge Function: participant-join (QR boarding, no Supabase Auth account)
// Deploy with JWT verification OFF (participants have no user token):
//   supabase functions deploy participant-join --no-verify-jwt
// Security does not depend on the gateway check: the handler only accepts lookup/confirm/resume,
// requires a server-side name match, allows one active device per participant (DB unique index),
// stores token hashes only, and can record nothing but BOARD for the matched participant.
// Build the shared bundle first: `npm run build:edge`.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
// @ts-types="../_shared/game-server.d.ts"
import { createSupabaseJoinRepository, handleJoinHttpRequest, resolveAdminKey } from '../_shared/game-server.js';

const url = Deno.env.get('SUPABASE_URL');
if (!url) throw new Error('SUPABASE_URL is not available');
const admin = createClient(url, resolveAdminKey((name) => Deno.env.get(name)), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const deps = {
  repo: createSupabaseJoinRepository(admin),
  allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  now: () => Date.now(),
};

Deno.serve((req: Request) => handleJoinHttpRequest(req, deps));
