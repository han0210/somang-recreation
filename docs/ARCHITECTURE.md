# System Architecture

## 1. Architectural Goal

Support a reliable real-time quiz game with one authoritative game session shared across three interfaces:

1. Operator dashboard
2. Projector game screen
3. Participant mobile interface

The implementation must keep gameplay decisions separate from animation rendering.

## 2. Logical Architecture

**Status:** 🟡 Proposed architecture. Roles, routes, and data visibility are now confirmed in Section 14 (operator observer mode, 2026-10-29).

```text
Participant Phones
       |
       | Join / Reconnect / Read State
       v
Real-Time Backend <-------- Operator Dashboard
       |                    Start / Reveal / Award
       |
       v
Persistent Session State
       |
       | Subscribe / Synchronize
       v
Projector Game Client
       |
       v
Phaser 2D Renderer
```

The operator interface submits commands.

The backend validates and persists valid state changes.

The projector renders the resulting state.

Participant phones display personalized information.

## 3. Authority Model

### ✅ Confirmed Product Rules

Only the operator can:

- Start the game
- Reveal the official answer
- Award EXP
- Undo EXP awards
- Advance to the next question
- Control stage transitions

Participants can:

- Join the session
- Enter their names
- Confirm their character
- View their own progress

The public display (✅ 2026-10-29) can only read the public game state. It sends no commands.

The operator (✅ 2026-10-29) is an authenticated `OPERATOR` role outside the participant model. See Section 14.

### 🟡 Proposed Technical Rule

All protected commands must be authenticated and authorized on the server.

UI visibility alone does not establish permission.

## 4. Domain Entities

### GameSession

Suggested fields:

- id
- status
- currentStageId
- currentQuestionId
- progressionPhase
- createdAt
- startedAt
- completedAt
- version

### Participant

Suggested fields:

- id
- displayName
- normalizedName
- characterId
- carriageId
- seatId
- joinedAt
- connectionStatus
- sessionId

### CharacterAsset

Suggested fields:

- id
- assetPath
- previewPath
- portraitPath
- metadata

### Question

Suggested fields:

- id
- stageId
- order
- questionType
- prompt
- mediaPath
- hintData
- difficulty
- expValue

Question media and EXP values must remain configurable.

### ExperienceTransaction

Suggested fields:

- id
- sessionId
- participantId
- questionId
- amount
- commandId
- awardedBy
- createdAt
- reversedAt

### Stage

Suggested fields:

- id
- name
- order
- environmentKey
- questionIds

## 5. Game State Machine

**Status:** 🟡 Proposed technical state model

```text
LOBBY
  |
  | Operator starts game
  v
TRAVELING
  |
  | Arrival animation completes
  v
QUESTION_ACTIVE
  |
  | Operator enters and reveals answer
  v
ANSWER_REVEALED
  |
  | Operator awards EXP
  v
ANSWER_REVEALED
  |
  | Operator advances
  v
TRAVELING
```

The application must also support interruption and recovery.

**Stage-level states (✅ implemented; 2026-11-14 direct transition replaces the 2026-11-06 inter-stage lobby):** the engine's `phase` (`lobby` → `playing` → `finished`) and, while playing, `stagePhase`:

```text
briefing --BEGIN_STAGE (operator)--> playing --stage completed (recorded once, clears.direct)--> briefing (or playing) of the next stage
   (projector: completion animation → blackout → next-stage arrival; everyone boarded is now in that stage)
legacy logs only (clears without direct, before 2026-11-14):
playing --stage completed--> transit --ENTER_STAGE (participant)--> transit --START_STAGE next (operator)--> briefing of the next stage
playing --final stage completed--> cleared --FINISH_GAME (operator)--> finished
```

Participant location is not stored separately; it is derived from the public state (`participantLocation`): initial lobby / initially entered / inter-stage lobby / entered next stage / in stage / can join the current stage / finished. `transitEntered` is cleared when the next stage starts.

A question with no correct recipient can still advance.

EXP awards should not force automatic progression.

## 6. EXP Transaction Rules

### ✅ Confirmed

- EXP is awarded through operator selection.
- The same participant cannot receive the same question award twice under the default rule.
- Multiple participants may receive an award for one question.
- Awards must be reversible.

### 🟡 Proposed Implementation

Use a unique constraint or equivalent atomic enforcement on the active award associated with a participant and question.

Use unique command IDs for idempotency.

An Undo action should reverse a previous transaction instead of silently destroying the audit trail.

EXP totals should be derived consistently from valid transactions.

## 7. Real-Time Synchronization

### 🟡 Proposed

Each client subscribes to authoritative session updates.

Updates may include:

- Participant joined
- Participant reconnected
- Game started
- Question changed
- Answer revealed
- EXP awarded
- EXP reversed
- Participant leveled up
- Stage changed
- Train departed
- Train arrived

Clients should ignore stale updates using session versioning or equivalent ordering guarantees.

## 8. Reconnection

### Required Behavior

- Reloading must not reset EXP.
- Reconnecting must not create a second participant.
- Clients must recover the current game state.
- Late messages must not revert newer state.
- Animation may restart visually without repeating EXP transactions.

- (2026-11-06) The phone screen is chosen from the participant's location in the current public state, so a reconnecting phone lands in the correct lobby or stage; a participant who already entered the next stage stays entered.

### ⏳ Undecided

Exact reconnect identity policy.

Name entry alone must not be assumed to prove participant ownership.

## 9. Image and Personal Data Handling

### ✅ Confirmed

Pre-created character images are used rather than generating characters live.

### 🟡 Proposed

- Keep original photographs out of the public game asset directory.
- Publish only approved character assets.
- Limit access to member mapping data.
- Use opaque participant IDs internally.
- Define retention and deletion procedures.
- Obtain permission for identifiable personal artwork.

## 10. Recovery and Logging

### 🟡 Proposed

Record important operator commands:

- Game start
- Answer reveal
- EXP award
- EXP reversal
- Manual correction
- Question advancement
- Stage transition

The operator should be able to identify the last successful action after an interruption.

## 11. Architectural Invariants

- Participant clients cannot modify EXP.
- The projector cannot start or advance the game.
- EXP awards are not triggered by animation callbacks.
- A question advance must not duplicate an earlier award.
- Reconnection must not create duplicate participants.
- Official rankings must derive from the authoritative state.
- Animation failures must not corrupt scoring data.

## 12. Unresolved Architecture Decisions

- Backend provider
- Authentication implementation (operator role ✅ decided in Section 14; mechanism 🟡 proposed)
- Data retention policy
- Detailed schema
- Offline recovery design
- Multi-operator support
- Late-join policy
- Final stage completion state

## 13. Implementation Status

🛠 This document describes the intended architecture, not a verified implementation.

### Baseline (reviewed 2026-10-29, commit `7330095`)

- Rules engine: pure TypeScript in `src/game/engine.ts` (`validateCommand`, `applyEvent`, `replayEvents`). State is derived from an ordered event log; Undo marks an award as reversed instead of deleting it. This matches Sections 6 and 11 and can be reused by a server.
- Public view: `src/game/publicView.ts` (`toPublicView`) excludes the answer until it is revealed.
- Authority: the operator browser (`src/shared/gameStore.ts`, `createHostStore`). This does not meet the server-authoritative model in Section 3.
- Idempotency: duplicate awards for the same participant and question are rejected; there are no command IDs.
- Data exposure: question answers are bundled into the client code (`src/data/questions.ts`).
- Train state: travel is a visual transition only; the authoritative state has no `TRAVELING` phase.

### Update (2026-10-29, commit `0815a3f`, S1)

- Engine: stage-aware flow (`stageId`, `currentQuestionId`, `START_STAGE`, `SELECT_QUESTION`), persistent reveals with rollback (`revealedQuestionIds`, `HIDE_ANSWER`), display-only timer, and `commandId` idempotency (duplicates return the original result; replay skips repeats). Unit-tested.
- Still local only: authority, synchronization, and answers in the bundle are unchanged (Section 14.6).

Inspect the actual repository before using it as a migration plan.

## 14. Operator Observer Mode

**Status:** ✅ Confirmed by the project owner on 2026-10-29 (Option A, dedicated operator observer mode). Implementation: not started.

### 14.1 Roles

| Role | Identity | Can do | Cannot do |
|---|---|---|---|
| `OPERATOR` | Authenticated account; separate from participant registration | All game commands for every stage; view answers privately; monitor registrations, connections, and sync | Join through the QR flow; appear in the roster; own a character, EXP, level, rank, or prize |
| Participant | Name match plus device token (QR flow) | Join, confirm character, view own progress | Any game command |
| Display | Read-only public subscription | Read the public game state | Any command; read private question data |

- The operator is never stored in the participant roster, and no fake participant represents the operator.
- Operator authentication and participant registration are separate systems.

### 14.2 Routes and physical setup

- `/operator`: private dashboard on the MacBook's built-in screen; requires operator sign-in.
- `/display`: read-only public screen, fullscreen on the external projector or monitor (macOS extended display, not mirroring).
- Both routes stay synchronized through the backend even in separate browsers or on separate devices. A same-browser channel is not enough.
- 🟡 Proposed: build `/operator`, `/display`, and the participant page as separate Vite pages (multi-page build, no new dependency), so the display bundle contains no operator code or question data and the static host needs no rewrite rules.
- Superseded: the hash routes `#/host` and `#/projector` are development-only once `/operator` and `/display` exist.

### 14.3 Server components (🟡 proposed; backend approval pending)

```text
/operator ──(operator JWT)──> game-command function ──> engine.ts (validate + apply)
    ^                                  |                         |
    |  operator view (with answers)    v                         v
    +─────────────────────────── events table (unique session+seq, unique session+commandId)
                                       |
                                       v
                               public_state (PublicView only)
                                       |
                 Realtime subscription (read-only)
                    /display        participant phones
participant phones ──> participant-join function (name match, device token) ──> BOARD / ENTER_STAGE event (own participant only)
```

- `game-command` checks the caller's operator role on every request, runs the shared engine, appends the event, and publishes the new `PublicView`.
- `participant-join` accepts only name matching and character confirmation and can only record the matched participant's own entry: `BOARD` at the initial portal or when joining a stage already in progress, `ENTER_STAGE` at the inter-stage lobby's right entrance (2026-11-06; reachable only in sessions restored from pre-2026-11-14 logs). It can never change the shared phase. `ENTER_STAGE` is not accepted from `game-command`.
- The display and participants read `public_state` only. Row-level security blocks every write from them.
- Question content with answers is stored server-side and readable only by the operator role.

### 14.4 Data visibility

| Data | Operator | Display | Participant |
|---|---|---|---|
| Unrevealed answers, correct options, crossword letters | ✅ | ❌ | ❌ |
| Revealed answers and revealed crossword cells | ✅ | ✅ | ✅ |
| Participant names, characters, levels, EXP, ranking | ✅ | ✅ | Own progress (others 🟡) |
| Event history and grant IDs (for Undo) | ✅ | ❌ | ❌ |
| Connection and sync status | ✅ | ❌ | ❌ |
| Stage 3 puzzle answers, validation rules, solution paths, unrevealed hints | ✅ | ❌ | ❌ |
| Stage 3 future chapters' objects, evidence, puzzles | ✅ | ❌ | ❌ |
| Stage 3 discovered evidence, revealed hints, attempt results, current step | ✅ | ✅ | ✅ |

### 14.5 Synchronization and restoration

- The server assigns `seq` and `at`. Clients ignore states older than the last `seq` they rendered.
- After a refresh or reconnection, `/operator` and `/display` load the latest state from the server, then subscribe.
- The timer is computed from server time. Clients estimate their clock offset from server responses.
- `/operator` shows sync status (connected, last `seq`, pending command) and participant connection status (presence).
- Commands are retried with the same `commandId`; the engine returns the original result instead of applying a duplicate.

### 14.6 Minimum required changes

| Area | Current | Required |
|---|---|---|
| Engine rules | Shared, pure TypeScript; `commandId` done (S1) | Reuse unchanged on the server |
| Operator identity | None (anyone opening `#/host` controls the game) | `OPERATOR` role with server-checked authentication |
| Authority | Operator browser (`createHostStore`) | Server `game-command` function |
| Sync | `BroadcastChannel` + `localStorage` (same browser only) | Backend realtime; local mode kept only as the 🟡 emergency fallback |
| Display data | Replays the full event log with the bundled question data | Receives `PublicView` only; no question data in its bundle |
| Answers | Bundled in `src/data/questions.ts` | Server-side content, operator-only |
| Routes | `#/host`, `#/projector` | `/operator`, `/display` |
| Participant join | Operator toggles boarding | `participant-join` function; operator boarding kept as a correction tool |
| Roster and ranking | Participants only | Unchanged; the operator is never added |

### 14.6.1 O1 status (2026-10-29)

- Done in local mode:
  - Vite multi-page build: `operator/index.html` → `/operator/` and `display/index.html` → `/display/`.
  - `/display` receives only `PublicView` messages through `src/sync/publicChannel.ts`. Its `PublicTransport` interface is the adapter boundary that a Supabase Realtime transport replaces.
  - `/operator` publishes through `src/operator/connectPublisher.ts`.
  - Legacy `#/host` and `#/projector` redirect to the new pages.
- Not yet secure: the operator and dev-menu bundles (`HostPanel` chunk) still contain answers and are downloadable from the same host. `/operator` has no authentication. Synchronization works only between windows of one browser.

### 14.6.2 Server mode status (2026-10-30)

- Implemented:
  - Migration `supabase/migrations/20261030000000_game_backend.sql`
  - Edge Function `game-command` (`src/server/*`, bundled by `npm run build:edge`)
  - Operator sign-in with remote store (`src/operator/ServerOperatorApp.tsx`, `remoteHostStore.ts`)
  - Realtime display (`src/sync/realtimePublicTransport.ts`)
  - Publishable-key support with secret-key guards
- Production builds exclude local mode and the dev menu. The full-bundle check passes.
- Verified locally only: unit tests, RLS tests on PostgreSQL with a role stub, Deno type check and run, and a browser check of the sign-in and waiting screens.
- Not yet verified on the live Supabase project.

### 14.7 Stage 3 state (added 2026-10-29)

- Stage 3 is a stage with `mode: 'escape'` in the same event log. There is no separate scoring engine.
- State slice `escape`: current step, investigated objects, discovered evidence, revealed hint levels, attempts, solved puzzles (the train state and active obstacle are derived from the step).
- The script (`EscapeScript`) is content data validated by `validateEscapeScript`. On the server it is operator-only content like the questions.
- Commands go through the same validation, `commandId` idempotency, and server authorization as all other commands. Answer correctness is computed at validation and fixed in the event.
