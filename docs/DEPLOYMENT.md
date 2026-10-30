# Deployment Runbook — Supabase and Vercel

**Status:** ✅ Backend and hosting decided (Supabase, Seoul `ap-northeast-2`; Vercel). 🛠 Not yet deployed or verified on the live project.

Project: `https://pyftwfdctooziundtatg.supabase.co`

## 1. Keys and secrets

| Value | Where it lives | Who handles it |
|---|---|---|
| Project URL | `.env.local`, Vercel env `VITE_SUPABASE_URL` | Public |
| Publishable key `sb_publishable_…` | `.env.local`, Vercel env `VITE_SUPABASE_ANON_KEY` | Public (browser-safe; RLS decides access) |
| Secret key `sb_secret_…` / legacy service role | Injected by Supabase into Edge Functions only (`SUPABASE_SECRET_KEYS`) | Never copied anywhere |
| Database password | Owner's password manager; typed only into `supabase link` / `db push` prompts | Owner only |
| Operator email and password | Supabase Auth user | Owner only |

- `vite.config.ts` refuses to build when a `VITE_` variable contains a secret key.
- `src/sync/supabaseClient.ts` disables server mode for non-publishable keys.

## 2. One-time Supabase setup (owner, dashboard)

1. Authentication → Sign In / Providers: Email enabled; turn off "Allow new users to sign up".
2. Authentication → Users → Add user: operator email and password, "Auto Confirm User" on.
3. Project Settings → API Keys: copy the Publishable key into `.env.local` (local) and Vercel (Section 5).

## 3. Database migration (owner, terminal on the Mac)

```bash
brew install supabase/tap/supabase          # Supabase CLI
cd ~/Desktop/somang_recreation
supabase login                              # browser login
supabase init                               # creates supabase/config.toml; keep existing migrations
supabase link --project-ref pyftwfdctooziundtatg   # prompts for the database password
supabase db push                            # applies supabase/migrations/*.sql
```

Then, in the SQL Editor, register the operator:

```sql
insert into public.operators (user_id)
select id from auth.users where email = 'OPERATOR_EMAIL';
```

Verify in the Table Editor that RLS is enabled on all five tables. Verify in Database → Publications that `supabase_realtime` includes `public_states` and `game_events`.

## 4. Edge Function (owner, terminal)

```bash
npm run build:edge                          # bundles the shared game engine for Deno
supabase functions deploy game-command      # keep JWT verification ON (default)
supabase secrets set ALLOWED_ORIGIN=https://YOUR-VERCEL-DOMAIN
```

Rebuild with `npm run build:edge` before every deploy so the server enforces the current rules.

## 5. Game content (owner)

```bash
npm run content:template                    # private/content.json (demo data as a template)
# edit private/content.json with the real roster, questions, and answers
npm run content:sql -- private/content.json "Somang Salvation Train"
```

- Run the generated `private/seed-*.sql` once in the SQL Editor. It deactivates the previous session, then creates a new active session, its private content, and an answer-free initial public state.
- For a rehearsal with demo data: `npm run content:sql -- --demo "Rehearsal"`.
- `private/` is Git-ignored. Never commit or share seed files: they contain answers.

## 6. Vercel (owner, dashboard)

1. Push the repository to GitHub, then import it in Vercel.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
3. Environment variables (Production and Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable key).
4. After the first deploy: Supabase → Authentication → URL Configuration → Site URL = the Vercel URL. Then set `ALLOWED_ORIGIN` (Section 4) to the same URL.
5. Open `https://…/operator/` (sign in) and `https://…/display/`. Check whether `/operator` without a trailing slash also works on Vercel.

## 7. Post-deployment verification

| Check | Expected |
|---|---|
| `/display/` before sign-in anywhere | Waiting screen or lobby. No answers in network responses |
| `/operator/` with a non-operator account | "No operator permission" |
| Operator command | Display updates within about 1 second |
| Refresh `/display/` or toggle network | State restored |
| Same command retried | Applied once (TC-076) |
| Anonymous REST call to `game_content` | Permission denied |

## 8. Local verification commands

- `npm test`: unit tests, including the server command service.
- `npm run build && npm run check:public-bundle`: no answer data in any deployed file.
- `npm run test:db`: migration and RLS on a local PostgreSQL with a Supabase role stub (requires PostgreSQL binaries).
