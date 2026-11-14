# Final Lobby and Game Flow — Approved Specification, Audit, and Plan

Game: **Patience of hope** — 소망으로 이어지는 우리의 여정 (official title since 2026-10-30; the in-story train is 소망호 (SOMANG EXPRESS)).

Owner decision received 2026-10-30. It supersedes earlier lobby and flow notes where they conflict (bus lobby, manual stage departure, boarding on name confirmation, automatic token resume). Stage 1, Stage 2, and Stage 3 rules are unchanged.

**Update 2026-11-06 — inter-stage lobby (approved):** the stage-to-stage part of this flow ("path opens → automatic train continuation") is replaced by the inter-stage lobby in Section 1.7. The initial lobby and boarding below are unchanged. Sections 2 and 4 are a historical audit and plan (2026-10-30).

## 1. Approved interaction model

Landscape QR entry → name confirmation → shared horizontal lobby → central 입장하기 portal → operator starts the train → obstacle → mission briefing → operator clicks 게임 시작 → mission resolution → path opens (completion animation) → **automatic group transfer to the inter-stage lobby → each participant walks right and enters the next-stage entrance → waiting → operator starts the next briefing → 게임 시작** (Section 1.7).

### 1.1 Operator policy

- The operator is an observer: no avatar, EXP, or rank.
- The operator starts the adventure, and starts each stage with 게임 시작 after its mission briefing.
- The operator selects questions, confirms answers, awards EXP and Undo, and controls Stage 3 investigation and hints.
- After a stage is cleared, the completion animation plays and everyone is moved automatically into the inter-stage lobby (Section 1.7). The operator then starts the next stage's briefing (「STAGE n 브리핑 시작」) and 게임 시작. The operator has no stage-entry or entry-cancellation control. Recovery controls (manual start of an uncompleted stage) stay, separated from normal gameplay.
- Portal entries never start Stage 1 by themselves.

### 1.2 Lobby (MapleStory-style, side view)

- Evening station: blue-purple sky, warm lights, trees, lanterns, flowers, a visible train, a large glowing portal in the center labeled exactly `입장하기` (never 탑승하기).
- One horizontal walkable platform. Left/right only: no depth axis, jumping, attacks, collisions, chat, inventory, or back-facing sprites. Walk cycles and idle states.
- About 20 characters with name labels, a readable entered count, 1920 × 1080 projector support.
- Built from reusable layers, sprites, and UI, not a flattened concept image.
- Camera: the projector keeps the portal and participants readable; each phone always shows its own character.

### 1.3 Mobile (landscape from the first screen)

Flow: scan QR → `/join/` → welcome and rotation guidance → real name → confirm character → lobby → move → approach portal → 입장하기 → wait for the operator.

Exact text:

- `소망부 레크리에이션에 오신 걸 환영합니다!`
- `휴대폰을 가로로 전환해주세요.`
- `가로 화면에서 이름을 입력하고 캐릭터를 움직일 수 있어요.`

Requirements:

- Portrait shows rotation guidance (mention the orientation lock) and disables controls. Entered data and state survive rotation.
- No forced rotation, no Screen Orientation lock, no forced fullscreen. Handle iOS Safari and Android browsers, virtual keyboards, safe areas, browser bars, and short landscape heights. No page scroll or zoom during movement.
- Controls: bottom-left large ◀ ▶ with touch-and-hold. Movement stops on release, cancel, or loss of focus. Bottom-right contextual 입장하기, enabled only near the portal, with clear feedback. No joystick.

### 1.4 Identity

- Roster matching stays. Names are unique; no passwords or Supabase Auth accounts for participants.
- Reopening `/join/` always asks for the name again. A stored device token may provide server-side continuity only after the name is re-entered.
- The same participant ID, EXP, level, and rank survive reconnection. No duplicate records, no duplicate portal entry. Operator correction remains.

### 1.5 States (conceptual)

| State | Meaning |
|---|---|
| IDENTIFIED | Name matched and character confirmed |
| IN_LOBBY | Visible and movable in the shared lobby |
| ENTERED | Activated the portal (server-recorded once) |
| GAME_IN_PROGRESS | Operator started the adventure |
| INTER_STAGE_LOBBY | After a stage is completed: in the shared inter-stage lobby, movable (2026-11-06) |
| ENTERED_NEXT | Entered the right-side next-stage entrance (server-recorded once, `ENTER_STAGE`), waiting for the operator |

Server authority:

- The server decides identity and portal entry. Portal entry is idempotent, and the count uses distinct participant IDs.
- Movement is never stored per frame in PostgreSQL; it uses ephemeral real-time messages for about 20 players.
- On portal entry: validate proximity and eligibility, record once, play a short animation, remove the character from the lobby, and update the count.
- Operator recovery: review entries, correct assignments, reset a single entry, and start without waiting for everyone. No destructive mass reset without confirmation.

### 1.6 Train world and stages

Every stage follows: mission briefing (started by the operator) → operator clicks 게임 시작 → stage interface → objectives resolved → blocked path opens (completion animation) → automatic transfer to the inter-stage lobby (Section 1.7). Stage 1 starts from the initial lobby when the operator starts the train. Pacing is brisk; no long seal-breaking cinematics. One consistent train design replaces the legacy bus.

| Stage | Briefing (exact) | Gameplay | Completion |
|---|---|---|---|
| 1 기도의 숲 | `STAGE 1 — 기도의 숲` / `막혀버린 숲길!` / `소망호가 장애물에 막혀 멈췄습니다.` `9개의 낱말퀴즈를 모두 완성해 길을 열어주세요!` | Approved crossword: numbered positions, one syllable per cell, participants on both sides, oral answers confirmed by the operator, EXP + Undo, no answers before reveal | All 9 entries → close board → forest scene → path opens → completion animation → inter-stage lobby (1.7) |
| 2 기억의 도서관 | `STAGE 2 — 기억의 도서관` / `잠겨버린 기억의 문` / `소망호가 거대한 도서관의 닫힌 문 앞에 멈췄습니다.` `소망부의 추억이 담긴 퀴즈를 풀어 기억의 문을 열어주세요!` | Frontal library quiz board with four large choices, participants on both sides with names, levels, EXP; no audience rows, carpets, or clutter | All configured questions → gate scene → gate opens → completion animation → inter-stage lobby (1.7) |
| 3 사라진 종착역 | Briefing after the first obstacle, then 게임 시작 | Existing cooperative escape room: three chapters, persistent clues, operator-controlled investigation and hints, no EXP, no elimination | Each obstacle resolved → train advances automatically; final → arrival, ending with participants, final rankings and prize drawing |


### 1.7 Inter-stage lobby (✅ approved 2026-11-06)

Flow: stage completed → completion animation (about 6.5 s) → automatic group transfer to the inter-stage lobby → individual movement → right-side next-stage entrance → individual waiting → operator-controlled briefing → operator-controlled gameplay start.

- Exists between Stage 1 → 2 and Stage 2 → 3. No exit portal in the completed stage, no exit interaction in the lobby.
- Provisional background: the station artwork of the initial lobby is temporarily reused (final background pending); the portal is moved to the right (game x = 790) and its sign shows the next stage's approved name, with a 「STAGE n 입구」 banner. No new artwork.
- Phones: the same ◀ ▶ hold controls; characters start on the left/centre by seat; 입장하기 is enabled near the right entrance. After entering: a waiting panel until the operator starts.
- Server: `participant-join` `enter` records `ENTER_STAGE` (own participant only, once, proximity to the right entrance). It never changes the shared phase.
- Operator: a status panel (entered / still in lobby / not joined) and 「STAGE n 브리핑 시작」 (`START_STAGE`), then 게임 시작 (`BEGIN_STAGE`). Starting does not wait for everyone; remaining participants join the stage and keep score eligibility.
- Projector: the shared lobby with the entrance, entry animations, and 「STAGE n 입장 x / y」. It never follows the first entrant and switches only when the operator starts the briefing.
- Movement messages carry a scene key (`initial`, `transit-<stage>`) so positions of different lobbies never mix (Section 3).
- Late arrival and reconnection: `RULES.md` Section 4 (2026-11-06).

**Provisional artwork (2026-11-06 review):** the current background is a TEMPORARY reuse of the station lobby artwork. The final inter-stage background is not decided: it will reuse suitable approved stage background artwork or come from separately provided Codex assets. Replacing it changes only the rendering layers (`src/lobby/lobbyRenderer.ts`, `src/lobby/assets/`), not movement, entrance positions (`src/lobby/geometry.ts`), entry checks, or game state (guarded by `src/lobby/artBoundary.test.ts`).

**Realtime review (2026-11-06):** positions are cosmetic and relayed by the projector page (Section 3). If the projector page is closed, phones still move locally and entries still work (server-authoritative); other characters on phones stop updating. After reopening, positions return within one heartbeat (≤ 3 s) and entries are not replayed. Simulated load for 20 phones: about 27 messages/s inbound with normal movement, up to about 119 messages/s if everyone taps continuously (above the Free plan's 100/s), plus about 20/s for snapshots.

## 2. Audit of the current implementation (2026-10-30, commit `15bb1ad`)

| Area | Current | Status against this spec |
|---|---|---|
| Operator auth, `game-command`, EXP, Undo, ranking, Realtime public state | Working live | Reuse unchanged |
| QR on the display lobby, `/join/` page | Working live | Reuse; page layout must become landscape-first |
| `participant-join` `confirm` | Registers the device **and records BOARD** | Conflict: confirmation must not enter. Becomes IDENTIFIED only |
| `participant-join` `resume` | Restores the participant from the stored token without the name | Conflict: removed; the token is used only inside `confirm` after the name is re-entered |
| Portal entry | None | Missing: new `enter` action reusing engine `BOARD` (idempotent) |
| Lobby presence and movement | None | Missing: ephemeral Broadcast channels (Section 3) |
| Projector lobby | Bus scene with a QR panel | Missing: station lobby with portal, avatars, and count |
| `participant_devices`, operator `release`, engine `UNBOARD` | Implemented | Reuse for correction and single-entry reset |
| Engine flow | `START_GAME` enters Stage 1 directly; `START_STAGE` is a manual departure | Conflict (Phase B): needs a briefing sub-state, a `게임 시작` command, and automatic continuation on completion |
| Train art | `src/art/train.ts`, `src/design3/sceneTrain.ts` (approved demo) | Reuse for the lobby backdrop and Phase B |
| Projector scene | `BusScene.ts` (Phaser, legacy bus) | Replace in Phase B |
| Stage 1 crossword, Stage 2 board, Stage 3 display | Engine and public view only; display screens not built (plan S4, S5, S3-E3) | Phases C–E |
| Avatars | 24 × 32 front-facing bust (`src/art/avatar.ts`) | Extended with legs and walk frames for the lobby |

Database migration: none needed for Phase A. `participant_devices` already represents IDENTIFIED, `game_events` `BOARD` represents ENTERED, and IN_LOBBY is ephemeral. Phase B adds engine events only (event log), so no schema change is expected there either.

## 3. Lobby real-time design (Free plan limits)

Supabase Realtime Free plan limits: 100 messages per second for the project, counted once per sender and once per receiving client; Presence limited to 5 calls per client per 30 seconds and 20 Presence messages per second per project. Presence is therefore not used.

- Phones do not subscribe to each other's movement. Each phone posts to `lobby-in:<session>` over Realtime REST (`httpSend`) only when its direction changes, when it stops, and as a 3-second heartbeat while visible.
- The display (`/display/` only) is the hub. It subscribes to `lobby-in`, extrapolates motion (dead reckoning), drops players silent for 10 seconds, and broadcasts a compact snapshot to `lobby-out:<session>` once per second.
- Phones subscribe to `lobby-out` and render others by extrapolating the snapshot. Their own character is local and immediate.
- Estimate for 20 phones: about 25 messages/s in, about 21 messages/s out, within the limit.
- Limitations: other players appear on phones only while the display page is open. Movement messages are unauthenticated cosmetics; identity and entry are decided by the server.

## 4. Phased plan

| Phase | Scope | Exit check |
|---|---|---|
| A | (Visuals: placeholder only, rejected 2026-10-30; asset contract in `LOBBY_ASSETS.md`) Landscape `/join/` (welcome, rotation, name, confirm); IDENTIFIED/ENTERED split in `participant-join` (`enter` action, no `resume`); lobby motion model and Broadcast transport; phone lobby with hold controls and 입장하기; projector station lobby with portal, avatars, entry animation, count | Unit tests for the model, server, and controller; mocked browser run in portrait and landscape; then real phones after deployment |
| B | Engine briefing sub-state, `게임 시작` command, automatic continuation; Phaser train scene replacing the bus; obstacle and briefing overlays; operator controls rearranged with recovery controls separated | Engine TDD; full flow with sample data on two browsers |
| C | Stage 1 crossword display and operator panel; completion → path opens | Sample crossword playable; EXP and Undo regressions pass |
| D | Stage 2 library board; completion → gate opens | Sample quiz playable |
| E | Stage 3 display inside the train narrative | Sample run on two screens |
| F | Ending, rankings, prize drawing; rehearsal fixes | Full rehearsal on Nov 13 |

## 열차 창가 탑승자 (2026-11-14)

- 로비에서 소망호에 탑승(boarded)한 사람은 명단(좌석) 순서대로 창 10개 × 2자리에 앉아 보인다. 21번째부터는 자리 그림 없음 (탑승은 그대로).
- 같은 자리·같은 그리기로 Stage 1 도착, Stage 2 도착·출발, Stage 3 도착·터널·종착역 열차에도 보인다 (`src/lobby/seatedPassengers.ts` 공용, DOM 열차는 `src/projector/TrainPassengers.tsx`가 열차 그림과 같은 상자·움직임으로 겹침).
- 보이는 것만: 점수·진행·명령과 무관.
