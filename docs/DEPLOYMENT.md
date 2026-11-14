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
supabase db push                            # applies supabase/migrations/*.sql (3 files as of 2026-10-30)
```

Then, in the SQL Editor, register the operator:

```sql
insert into public.operators (user_id)
select id from auth.users where email = 'OPERATOR_EMAIL';
```

Verify in the Table Editor that RLS is enabled on all six tables (including `participant_devices`). Verify in Database → Publications that `supabase_realtime` includes `public_states`, `game_events`, and `participant_devices`.

## 4. Edge Function (owner, terminal)

```bash
npm install                                 # once after pulling: adds the qrcode dependency (QR sprint)
npm run build:edge                          # bundles the shared game engine for Deno
supabase functions deploy game-command      # operator commands: keep JWT verification ON (default)
supabase functions deploy participant-join --no-verify-jwt   # QR boarding: participants have no account
supabase secrets set ALLOWED_ORIGIN=https://YOUR-VERCEL-DOMAIN
```

Rebuild with `npm run build:edge` before every deploy so the server enforces the current rules. Deploy both functions after each rebuild.

`participant-join` runs without JWT verification on purpose: participants do not sign in. It only accepts `lookup`, `confirm` (name match → device token, no game event), and `enter` (device token + position near the portal → engine `BOARD` once). It cannot run any other game command.

Lobby movement uses Realtime Broadcast on public channels `lobby-in:<session>` and `lobby-out:<session>` (no database writes, no migration). Keep Realtime "Allow public access" enabled (Realtime settings); the display already relies on it. Phones send through the Realtime REST broadcast endpoint and fall back to the WebSocket if it is refused. Operator commands, including the `release` correction, stay in `game-command`.

## 5. Game content (owner)

```bash
npm run content:template                    # private/content.json (demo data as a template)
# edit private/content.json with the real roster, questions, and answers
npm run content:sql -- private/content.json "Patience of hope"
```

- Run the generated `private/seed-*.sql` once in the SQL Editor. It deactivates the previous session, then creates a new active session, its private content, and an answer-free initial public state.
- For a rehearsal with demo data: `npm run content:sql -- --demo "Rehearsal"`.

### 5.1 Official event session (official roster, 20 participants)

The roster is fixed in `src/data/officialRoster.ts` (brothers `b01`–`b10`, sisters `s01`–`s10`, in the approved order). The seed never deletes anything: it deactivates the current session (for example the rehearsal) and creates a new, clean session.

```bash
npm run content:template -- --official      # private/content-official.json: official roster + current questions
# replace questions/answers with the real content; do not edit the participants block
npm run content:sql -- private/content-official.json "Patience of hope" --official
```

- `--official` refuses to generate SQL unless the participants match the official roster exactly (20 names, order, IDs, 10 + 10 groups, no demo names). It warns while demo questions remain.
- Run the generated `private/seed-*.sql` once in the SQL Editor. The new session starts with no events, no device tokens, EXP 0, level 1, and nobody entered. Rehearsal sessions, their events, and their devices stay in the database, inactive.
- Phones and the display pick up the new active session on their next load. Ask participants to reload `/join/` and reload `/display/` and `/operator/` after switching.
- Roll back: in the SQL Editor, set `is_active` back on the previous session (and off on the new one). Nothing is lost.
- Status (2026-10-30): **not applied to the live project.** The owner will activate the official session after Stage 1–3 content is final.

### 5.2 Offline rehearsal roster (local mode only)

- Default: demo roster (fictional names), the safe default for development.
- Official roster: open the local operator with `?roster=official` (for example `/operator/?roster=official` in `npm run dev` or an offline build). The operator bar shows which roster is loaded.
- Each roster keeps its own local history, so demo and official rehearsals never mix.
- Server mode ignores this switch; the roster always comes from the active Supabase session.

### 5.3 Public `group` field

- Each public participant now carries `group`: `brother`, `sister`, or `null` for rosters without groups. Stage 1 and Stage 2 use it for placement only: brothers on the left, sisters on the right.
- EXP and ranking stay individual; there is no team score.
- Server functions write the public state, so the live display shows `group` only after both functions are rebuilt and redeployed (`npm run build:edge`, then deploy `game-command` and `participant-join`). Until then the field is absent and screens must treat it as `null`.
- `private/` is Git-ignored. Never commit or share seed files: they contain answers.

### 5.4 Approved character sprites (2026-11-12 rehearsal)

Approved walk sheets are attached to the official roster in `src/data/approvedCast.ts`. Since 2026-11-14 this covers all 19 participants with an approved walk sheet; only 임동호 keeps the existing character. The images are served from `public/assets/characters/cast/`. Updated sprites get new file names (for example `yoo-young-hoon-idle-v02-128.png`); earlier files stay in place so a session that still points to them keeps working.

For a session that is already running, `private/rehearsal-cast-patch-20261114.sql` adds the sprite paths to the active session without creating a new one (run it in the SQL Editor after the deploy, see the header of the file). For a new session, use the steps below.

Character data is stored in the session content when the seed runs, so a deploy alone does not change an existing session:

1. Deploy the code (push → Vercel) so the images under `/assets/characters/cast/` are online.
2. Refresh only the characters in your existing content file (questions and answers stay as they are; a new file is written, the original is not changed):

```sh
npm run content:cast -- private/content-official-stage1-stage2-stage3.json
```

3. Create the seed from the new file and run it once in the SQL Editor (this starts a new session, see 5.1):

```sh
npm run content:sql -- private/content-official-stage1-stage2-stage3-cast-<time>.json "Patience of hope" --official
```

If an image cannot be loaded, the screen falls back to the single 128 image, then to the existing character.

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
| Phone in portrait opens `/join/` | Welcome text and "휴대폰을 가로로 전환해주세요." guidance; no controls |
| Rotate to landscape, enter a roster name, confirm | Character shown; lobby opens; **entry count unchanged** (name confirmation is not entry) |
| Hold ◀/▶ on two phones | Both characters move on the display within about 1 second; each phone sees the other |
| Walk to the portal, press 입장하기 (also rapidly several times) | Button enables only near the portal; one entry recorded; display plays the portal animation and the count rises by 1 |
| Reopen `/join/` on the same phone | Name screen again; after re-entering the name, still entered, no duplicate entry |
| Same name on a second phone | "이미 다른 휴대폰으로 연결된 이름이에요." |
| Operator: participant card in the lobby | Toggles entry (입장 처리/입장 취소); the phone returns to the lobby after 입장 취소 |
| Operator: 잘못된 등록 정정 → 연결 해제 + 입장 취소 | Device released and entry cancelled; the name can be confirmed again |
| Realtime usage (Supabase → Reports → Realtime) during the lobby | Well under 100 messages per second with all phones in the lobby |
| Anonymous REST call to `participant_devices` | Empty result or permission denied |

## 8. Local verification commands

- `npm test`: unit tests, including the server command service.
- `npm run build && npm run check:public-bundle`: no answer data in any deployed file.
- `npm run test:db`: migration and RLS on a local PostgreSQL with a Supabase role stub (requires PostgreSQL binaries).

## 9. Troubleshooting (2026-10-30 live incident)

| Symptom | Verified cause | Fix |
|---|---|---|
| `/operator/`: "서버 오류가 발생했습니다" (HTTP 500, `code: INTERNAL`) | When the project was created without "automatically expose new tables", the service role has no SELECT on the new tables. The function fails at its first DB read (`isOperator`, 42501). Reproduced on PostgreSQL in strict mode | Migration `20261030120000_service_role_read_grants.sql` (SELECT only): `supabase db push`, then redeploy the function |
| `/operator/`: "이벤트 기록을 불러오지 못했습니다" while Realtime shows connected | React StrictMode (dev server) runs start → close → start. supabase-js returns the existing channel for a reused channel name and throws on `.on()` after `subscribe()` (verified with supabase-js 2.118.0 on the live project) | Unique channel names per subscription; start/close generation guard (`remoteHostStore.ts`) |
| `/display/` stays on "운영자 화면 연결을 기다리는 중…" | The display source was created once with `useMemo` and closed in the effect cleanup, so after a StrictMode remount it stayed closed | The source is created inside the effect (`DisplayApp.tsx`). The public-state channel uses a unique name |

- Since this fix, a 500 response from `game-command` includes `stage` and `dbCode` (never the DB message). The operator bar shows them, for example `서버 오류가 발생했습니다. (isOperator · 42501)`.
- Full error messages are only in Dashboard → Edge Functions → `game-command` → Logs.
