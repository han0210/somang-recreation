# Development Plan

## 1. Development Strategy

Build Patience of hope incrementally.

Do not implement all visual, multiplayer, and gameplay features simultaneously.

Prioritize a working end-to-end experience before adding advanced artwork.

## 2. Development Principles

- Validate requirements before implementation.
- Maintain clear architecture boundaries.
- Implement one functional vertical slice at a time.
- Write tests for critical state transitions.
- Preserve existing working features.
- Prefer simple implementations.
- Test in realistic event conditions.
- Keep documentation synchronized with code.

## 3. Phase 0 — Repository Review

**Status:** ✅ Completed on 2026-10-29

Outcome:

- Git repository initialized; baseline commit `7330095` (no remote configured).
- Repository inventory and gap analysis recorded in `FUNCTIONS.md` Section 10, `ARCHITECTURE.md` Section 13, `ART_DIRECTION.md` Section 12, and `TECHSTACK.md` Section 14.
- Documentation aligned with the project owner's Phase 0 decisions; `RULES.md` restored.
- No application behavior was changed.

Tasks:

- Inspect current project structure.
- Identify existing frameworks and dependencies.
- Review current game implementation.
- Compare code with documentation.
- Identify unfinished or conflicting features.
- Identify reusable assets.
- Check test coverage.

Deliverables:

- Repository inventory
- Gap analysis
- Architecture recommendation
- Updated implementation roadmap

Exit Criteria:

The existing application state is understood well enough to avoid destructive rewrites.

## 4. Phase 1 — Technical Foundation

Tasks:

- Confirm framework selection.
- Define shared types.
- Establish session persistence.
- Implement authenticated operator commands.
- Create basic real-time synchronization.
- Set up automated testing.

Exit Criteria:

Operator, participant, and projector clients can connect to the same game session.

## 5. Phase 2 — Participant Joining

Tasks:

- Generate a QR joining link.
- Build name-entry interface.
- Match registered names.
- Preview characters.
- Confirm boarding.
- Synchronize the joined participant list.
- Handle duplicate joins and reconnects.

Exit Criteria:

Twenty simulated participants can join without duplicated records or lost identities.

## 6. Phase 3 — Operator-Controlled Quiz MVP

Tasks:

- Implement operator game start.
- Display the active question.
- Support answer entry.
- Implement explicit answer reveal.
- Implement click-to-award EXP.
- Prevent duplicate awards.
- Support multiple recipients.
- Implement Undo.
- Advance questions through operator commands.

Exit Criteria:

A complete question can run from display to EXP award to next-question transition without manual database changes.

## 7. Phase 4 — Train Prototype

Tasks:

- Build a simple 2D train scene.
- Display the "소망부" text.
- Place participant character placeholders.
- Implement train stop and departure.
- Add basic background scrolling.
- Synchronize scene changes with quiz progression.

Exit Criteria:

The train responds to authoritative game commands without controlling scoring logic.

## 8. Phase 5 — Twenty-Participant Layout Validation

Tasks:

- Test 10-participant layout.
- Test 15-participant layout.
- Test 20-participant layout.
- Compare carriage configurations.
- Test nickname readability.
- Test recipient highlight visibility.
- Verify projector safe zones.

Exit Criteria:

The visual layout remains readable and does not obstruct questions.

Do not finalize all personalized art assets before this phase.

## 9. Phase 6 — Stage 1 Art and Content

Tasks (updated 2026-10-29; details in Section 18):

- Implement crossword puzzle data, validation, and the public board view.
- Implement entry selection, answer confirmation, and persistent reveals.
- Build the Stage 1 projector screen from the approved reference as independent components.
- Build the Stage 1 operator controls.
- Integrate the approved puzzle content.
- Implement EXP and level-up effects on the participant cards.
- ~~Initial-letter and name-question support~~ (superseded; existing code kept)

Exit Criteria:

Stage 1 can be played from start to finish.

## 10. Phase 7 — Stage 2 Art and Content

Tasks:

- Implement four-option multiple-choice questions and the reveal.
- Build the Stage 2 projector screen from the approved reference as independent components.
- Build the Stage 2 operator controls.
- Support approved event photographs (layout: decision D3).
- Integrate church and Somang-related content.
- ~~Book-inspired question visuals~~ (superseded by the approved quiz-show reference)

Exit Criteria:

Stage 2 can run without changes to the core scoring engine.

## 11. Phase 8 — Stage 3 Design

**Status:** 🟡 Format and difficulty curve confirmed on 2026-10-29 (escape room, three scenes). Content and priority still undecided; see Section 20.

Tasks:

- ✅ Confirm the game concept (escape room) and its difficulty curve.
- Write the mystery, puzzles, clues, and hints from verified source material.
- Define completion and the link to the award ceremony.
- Implement the Stage 3 engine module, operator controls, and display (Section 20).
- Create the required assets from the concept reference.

Do not implement unapproved boss mechanics.

## 12. Phase 9 — Awards and Ranking

**Status:** ⏳ Requires policy approval

Tasks:

- Confirm ranking rules.
- Confirm tie handling.
- Confirm prize allocation or drawing.
- Implement results interface.
- Test deterministic ranking outcomes.

## 13. Phase 10 — Event Readiness

Tasks:

- Run a full rehearsal.
- Test 20 physical or simulated clients.
- Verify projector layout.
- Validate operator commands.
- Test browser reloads.
- Test temporary network outages.
- Test scoring rollback.
- Verify approved content and assets.
- Prepare emergency recovery instructions.

Exit Criteria:

The game can be operated reliably through a complete simulated event.

## 14. Release Priorities

**Status:** ✅ Confirmed by the project owner on 2026-10-29

### P0 — Must be completed by the release deadline

- Operator-only game start
- QR-based participant joining
- Manual name-to-character matching
- Reliable real-time synchronization
- Correct EXP awards, duplicate prevention, and Undo
- Stage start controlled by the operator; inter-stage lobby with individual next-stage entry (2026-11-06, replaces train departure between stages)
- Functional Stage 1 and Stage 2
- Stage 3 (✅ added 2026-10-29): three connected mystery chapters, train movement between obstacles, investigation screens, interactive evidence discovery, persistent evidence collection, operator-controlled puzzle submission, progressive hints, chapter unlocking, cooperative ending, stable operator/display synchronization
- Persistent game state and reconnection
- Final results and an approved prize mechanism
- Successful live-event rehearsal

### P1 — Important

- 소망호 (SOMANG EXPRESS) train graphics based on the approved design reference
- Personalized pixel-art characters
- EXP and level-up animations
- Readable projector layout for 20 participants

### P2 — Optional

- Additional visual effects
- Advanced character animations
- Complex boss mechanics
- Nonessential gameplay features
- Stage 3 P1 (2026-10-29): advanced train animation, detailed scene transitions, particle effects, advanced sound, complex character animation, additional optional puzzles

If the deadline is at risk, P0 always wins over P1 and P2. Any reduction of P0 or P1 scope requires explicit approval from the project owner.

## 15. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Unstable venue network | High | Recovery and reconnection testing; check venue Wi-Fi and mobile data before Nov 10; 🟡 approved emergency fallback (Section 16.6) |
| Duplicate EXP | High | Atomic transactions, unique constraints, command IDs |
| Incorrect identity matching | High | Unique IDs, roster disambiguation, conflict handling |
| Backend not started (critical path) | High | Start backend on Oct 31 at the latest; keep the existing rules engine |
| Owner decisions or content delivered late | High | Decision and content due dates in Section 16.3 |
| Personalized art for 20 people | High | Generated fallback characters remain usable; PNGs are P1 |
| Unreadable characters | Medium | Real-display test by Nov 5 |
| Excessive art scope | High | Prototype already exists; no new art systems after Nov 9 |
| Late gameplay changes | Medium | Feature freeze on Nov 12 |
| Operator mistakes | High | Undo, clear states, rehearsals on Nov 11 and Nov 13 |
| GitHub push not yet completed | Medium | Push before backend work starts so the project has an off-machine backup |

## 16. Schedule

### 16.1 Confirmed dates

| Date | Meaning |
|---|---|
| 2026-10-29 (Thu) | Planning date |
| 2026-11-12 (Thu) | Development completion, release candidate approval, feature freeze |
| 2026-11-13 (Fri) | Full rehearsal, final verification, critical bug fixes only |
| 2026-11-14 (Sat) | Live event |

No new features after Nov 12. On Nov 13 only Critical defects (TEST_PLAN.md Section 12) may be fixed.

### 16.2 Milestones

The owner proposed the milestones in the first table. The second table is the 🟡 recommended order: backend work moves ahead of train visuals because every P0 item except the scoring engine depends on it, while the train is P1 and already exists as a demo.

| Owner proposal | Dates |
|---|---|
| Baseline and engine stabilization | Oct 29–30 |
| Train UI and visual integration | Oct 31–Nov 2 |
| Backend, QR joining, identity matching, real-time sync | Nov 3–6 |
| Stage 1 and Stage 2 content | Nov 7–9 |
| End-to-end testing and final integration | Nov 10–11 |
| Release candidate and feature freeze | Nov 12 |
| Rehearsal and critical fixes | Nov 13 |
| Live event | Nov 14 |

| 🟡 Recommended | Dates | Exit criteria |
|---|---|---|
| M1 Engine stabilization | Oct 29–31 | Command IDs, stage-aware question flow (Section 18.2), operator answer entry for live questions, live question entry, operator/public view split; unit tests pass |
| M2 Backend and authorization | Oct 31–Nov 1 | Session persisted; only the operator account can run protected commands (TC-007–010); concurrent award test passes |
| M3 Synchronization and joining | Nov 2–3 | Operator, projector, and phones share one session; QR join, name match, confirm, reconnect; 20 simulated clients (TC-031) |
| M4 Stage screens and train integration | Nov 3–7 | Stage 1 and Stage 2 screens (Section 18.3); train role per decision D1; real-display check for 10/15/20 participants |
| M5 Stage content and results | Nov 6–8 | Stage 1 and Stage 2 playable with approved content; results screen with the approved prize mechanism |
| M6 Characters and polish (P1) | Nov 8–9 | Personalized PNGs integrated if delivered; otherwise generated fallbacks |
| M7 End-to-end and mini rehearsal | Nov 10–11 | Full automated run; real phones; mini rehearsal on Nov 11 |
| RC and freeze | Nov 12 | Release criteria (TEST_PLAN.md Section 13) met; production deployed |
| Rehearsal | Nov 13 | Full rehearsal; critical fixes only |
| Event | Nov 14 | Smoke test before the event |

### 16.3 Owner dependencies and due dates

| Item | Needed by | Blocks |
|---|---|---|
| Backend approval (Supabase proposed) and a project/account created by the owner | Oct 31 | M2, M3 |
| Operator authentication mechanism (role model ✅ decided; 🟡 proposal: one operator account in the backend's auth service) | Oct 31 | M2 |
| Hosting choice and account (static frontend) | Nov 3 | Phone testing |
| GitHub push completed by the owner | Oct 31 | Off-machine backup |
| Late-join policy | Nov 2 | M3 |
| Duplicate-name list in the roster | Nov 2 | M3 |
| Prize mechanism (P0) and tie effect on prizes | Nov 4 | M5 results screen |
| Stage 3 puzzle script with verified church/member sources (D8, Section 20) | Nov 5 | Stage 3 content |
| Event display size, resolution, and access for a test | Nov 5 | M4 readability check |
| Roster with display group (left/right) for every participant | Nov 2 | M3, overflow layout |
| Stage 1 crossword puzzle data: grid, entries, answers, clues (D2, provisional format) | Nov 4 | M5 |
| Stage 2 multiple-choice questions (prompt, four options, correct option) and approved photographs; image layout per D3 | Nov 6 | M5 |
| Final roster and character photos with consent | Nov 3 (for PNGs) | M6 |
| Train palette and name-display decision | Nov 4 | M4 |

### 16.4 Critical path

Owner backend decision → M1 engine (command IDs, answer entry) → M2 backend and authorization → M3 synchronization, joining, reconnection → M5 content and results (needs approved prize mechanism) → M7 end-to-end → RC on Nov 12 → rehearsal on Nov 13.

Train graphics (M4) and personalized characters (M6) are off the critical path and can slip without blocking the event, provided the existing generated graphics are acceptable.

### 16.5 Simplifications that keep P0 intact (🟡 require approval where marked)

- Single operator account; no multi-operator support.
- Participant identity: name match plus a device token; ambiguous names resolved through the roster, not through extra screens.
- Server rules reuse the existing TypeScript engine instead of rewriting rules in SQL.
- Live question entry supports text questions only (images are prepared in advance). 🟡 approval needed
- ~~Stage 2 "book" presentation as a styled panel~~ (superseded: Stage 2 follows the approved quiz-show reference)
- Participant phones show join, confirmation, and personal progress only (no live animations).

### 16.6 Emergency fallback (🟡 proposal, requires approval)

The existing single-computer mode (operator and projector windows on one laptop, no phones) can run the quiz if the venue network fails. It must be started explicitly by the operator, never automatically, and it does not support phone joining. Approval is required because TECHSTACK.md Section 11 forbids silently switching to an unsynchronized mode.

### 16.7 Scope reductions requiring approval

| Item | Status |
|---|---|
| Stage 3 is P0 since 2026-10-29. Any reduced scope requires approval (Section 20.5). | ⏳ |
| Personalized PNGs for all 20 participants may not be ready; generated fallback characters would be used for missing ones. | ⏳ |
| Emergency fallback mode (16.6) | 🟡 |
| Text-only live question entry (16.5) | 🟡 |

## 17. Completion Definition

The project is event-ready on 2026-11-12 when:

- The operator can run the complete event without developer assistance.
- Participants can join and reconnect safely.
- EXP and rankings remain consistent.
- The projector remains readable.
- The game can recover from common operational errors.
- Approved content and artwork are loaded.
- A full rehearsal completes successfully.

## 18. Stage 1 and Stage 2 Implementation Plan (added 2026-10-29)

**Status:** ✅ Approved for S0–S1 on 2026-10-29 with decisions D1–D6 resolved (Section 18.4). Later steps follow this plan.

### 18.1 Reconciliation with the existing implementation

| Area | Current code (commit `11b7b51`) | Required | Change |
|---|---|---|---|
| Question flow | Linear `questionIndex`; `NEXT_QUESTION` | Stage 1 free entry selection; Stage 2 linear | `stageId`, `currentQuestionId`, `SELECT_QUESTION`, `START_STAGE` |
| Answer reveal | `answerRevealed` for the current question only | Crossword reveals stay visible | `revealedQuestionIds` |
| Question kinds | `text`, `name`, `image` | `crossword`, `choice` | Discriminated union by `kind` |
| Awards, duplicates, Undo | Implemented per question | Reuse | None (one crossword entry = one question) |
| Levels, ranking | Implemented | Reuse | None |
| Participants | `seat` 0–19 | `displayGroup`, `displayOrder` | New roster fields; `seat` kept for the train |
| Public view | Question, hints, boss prototype | Crossword cells without hidden letters, options without the correct one, timer, groups | Extend `toPublicView` |
| Timer | None | Informational | Display-only timer events |
| Network retries | No command IDs | Required (FR-011) | `commandId` (already in M1) |
| Projector | Bus scene | Approved stage screens | New React components; bus scene retired for Stages 1–2 per D1 |
| Operator panel | Linear controls | O-04 / O-05 (`UI_UX.md` 13.3) | New controls |
| Name masking | Used by Stage 1 demo data | Not used | Keep code; no deletion |
| Stage 3 prototype | Boss HP | Unchanged | None |
| Local storage | `somang:v1:events` | New event schema | Bump to `v2`; old development logs are not migrated |

### 18.2 Minimum required engine changes

State:

- `stageId: StageId | null`
- `currentQuestionId: QuestionId | null` (replaces `questionIndex`; `null` while a selection-mode stage waits for a selection)
- `revealedQuestionIds: QuestionId[]`
- `timer: { durationMs; elapsedMs; runningSince } | null` (display only; `null` = stopped at the default duration)
- `commandIds`: processed command IDs (idempotency)

Stage metadata gains `mode: 'select' | 'sequence'` (Stage 1 switches to `select` when the crossword content lands in S2; Stage 3 is unchanged).

Commands (all accept an optional `commandId`; a repeated `commandId` returns the original result and records nothing):

- `SELECT_QUESTION { questionId }`: selection-mode stage; the question belongs to the current stage; revealed entries may be selected again.
- `NEXT_QUESTION`: sequence mode moves to the next question of the same stage; at the end of Stage 2 (after the reveal) it completes the stage and moves everyone directly into the next stage (2026-11-14; formerly the inter-stage lobby); selection mode returns to the board. It never enters the next stage.
- `START_STAGE { stageId }`: only the next stage that has questions; in the inter-stage lobby only its destination. Since 2026-11-14 a recovery control only (stage completion enters the next stage directly); still used by sessions restored from older logs.
- `ENTER_STAGE { participantId }` (2026-11-06): inter-stage lobby only (sessions restored from pre-2026-11-14 logs); recorded by `participant-join` for the participant's own device; changes only that participant's location.
- `REVEAL_ANSWER`: adds the current question to `revealedQuestionIds`.
- `HIDE_ANSWER { questionId }`: D5 rollback for a revealed question of the current stage; EXP is unchanged.
- `START_TIMER`, `PAUSE_TIMER`, `RESET_TIMER { durationMs? }`: D4; affect only `timer`. Changing the question returns the timer to the stopped default.
- Unchanged: `BOARD`, `UNBOARD`, `START_GAME`, `REVEAL_HINT`, `GRANT_EXP`, `REVOKE_GRANT`, `ADJUST_EXP`, `FINISH_GAME`.

Derived values fixed in events at validation time (like `GRANT_EXP` amounts): the target question of `START_GAME`, `NEXT_QUESTION`, and `START_STAGE`, and the timer duration. Replay re-validates every event and skips one whose recomputed values differ.

Pure modules (TDD, S2):

- `crossword.ts`: `validateCrosswordPuzzle`, `crosswordToQuestions`, `toPublicCrossword` (letters only from revealed entries, so shared letters survive a rollback).
- `choice.ts`: `validateChoiceQuestion`, public projection without `correctOption` before the reveal.
- `displayGroups.ts`: split and order participants by group.

### 18.3 Phased checklist

| Step | Dates | Work | Done when |
|---|---|---|---|
| S0 | Oct 29–30 | Failing unit tests written for 18.2 | ✅ Done 2026-10-29 |
| S1 | Oct 30–31 | Engine state and commands (18.2), `commandId`, timer events | ✅ Done 2026-10-29 (commit `0815a3f`, 109 tests) |
| S2 | Oct 31 | Crossword, choice, and display-group modules; clearly labeled sample data; crossword preview route | Validator rejects every invalid fixture; preview renders the sample puzzle |
| S3 | Nov 1–4 | Backend, synchronization, joining (M2–M3) using the new engine | M2/M3 exit criteria |
| S4 | Nov 3–5 | Stage 1 projector D-06 and operator O-04 | Stage 1 playable locally with sample data |
| S5 | Nov 5–6 | Stage 2 projector D-07 and operator O-05 | Stage 2 playable locally |
| S6 | Nov 6–7 | Train only in lobby/boarding, between stages, and finale (D1); overflow layout only if the roster needs it (D6) | Lobby → Stage 1 → Stage 2 → results without manual steps |
| S7 | Nov 7–8 | Real content (puzzle by Nov 4, questions by Nov 6), results screen | Content validator passes; results per prize decision |
| S8 | Nov 9 | Real-display checks for 10/15/20 participants and the new test cases | `TEST_PLAN.md` Section 16 cases pass |

Then M7 (Nov 10–11), release candidate on Nov 12, rehearsal on Nov 13.

Schedule impact: the engine work extends M1 by about one day. D1 removes per-question train travel, which offsets most of it. If the schedule slips, reliability work (persistence, reconnection, idempotency, synchronized displays) takes priority over visual effects (Section 18.6).

### 18.4 Decisions (resolved 2026-10-29)

| ID | Decision | Status | Resolution |
|---|---|---|---|
| D1 | Train behavior | ✅ Approved | The train appears in the lobby and boarding sequence, between stages, and in the finale. No movement between individual questions. Small decorative train elements in the approved stage screens may remain. |
| D2 | Stage 1 crossword | 🟡 Provisional | About 10×10 cells and 12–15 manually authored entries to start; final size fits valid intersections. One Korean syllable per cell. No automatic generation. Validation for out-of-bounds entries, conflicting intersections, duplicate question IDs, and malformed answers. A preview is reviewed before the content is finalized. Content due Nov 4. |
| D3 | Stage 2 image questions | ✅ Approved | Text-only and image-based four-choice questions. Image questions use the central question area for the image with four readable options below. |
| D4 | Timer | ✅ Modified | Default 30 seconds. Starts only on an explicit operator command. Start, pause/stop, and reset. At zero shows "Time Up"; no advancement, penalties, or EXP. |
| D5 | Crossword reveal rollback | ✅ Approved | The operator can hide a wrongly revealed entry. Visible cells are recalculated from the remaining revealed entries. EXP Undo stays separate. |
| D6 | Participant overflow | ✅ Conditional | Up to ten per display group by default. Groups are never mixed automatically. An overflow layout is prepared only if the actual roster needs more than ten on one side. |

No remaining decision blocks S0–S1. Open items outside this plan: backend and operator authentication, prize mechanism, late-join policy, EXP balance, and Stage 3 (undecided) — see Section 16.3.

### 18.5 Not changed by this plan

Stage 3 (⏳ undecided; its gameplay is not modified), EXP amounts, the level formula, tie handling in ranking, duplicate-award prevention, Undo, and the name-masking code.

### 18.6 Reliability before effects

- Required tests for the stage work: persistence (TC-053, TC-054), reconnection (TC-005, TC-034–TC-036), command idempotency (TC-019, TC-066), and synchronized displays (TC-031–TC-033).
- Operator controls and projector content stay strictly separated (FR-026, FR-034, TC-058).
- When time is short, visual effects and polish (P1/P2) are cut before any reliability item.

## 19. Operator Observer Mode Checklist (added 2026-10-29)

Decision: ✅ Option A, dedicated operator observer mode (`ARCHITECTURE.md` Section 14). Minimum changes are listed in `ARCHITECTURE.md` Section 14.6. No change to the approved Stage 1/2 screens or to Stage 3.

| Step | Dates | Work | Done when |
|---|---|---|---|
| O1 | Oct 31 | Split pages: `/operator`, `/display`, participant page (Vite multi-page); the display consumes `PublicView` only | ✅ Done 2026-10-29 for `/operator` and `/display` (local mode). The participant page moves to O5. `/display` bundle check passes; answers remain in the operator and dev-menu bundles until O2–O3 |
| O2 | Oct 31–Nov 1 | Backend schema: sessions, events (unique session + seq, unique session + `commandId`), public state, operator-only question content, participants | 🛠 Migration written; RLS, constraints, and seed tested on local PostgreSQL with a Supabase role stub. Not yet applied to the live project |
| O3 | Nov 1–2 | Operator sign-in and `game-command` function reusing `engine.ts`; role check on every command | 🛠 Implemented and unit-tested (command service, HTTP layer, Deno type check). Live verification pending deployment |
| O4 | Nov 2–3 | Realtime subscriptions for `/operator` and `/display`; restore on refresh; sync status | 🛠 Implemented and unit-tested with fake transports. Live Realtime verification pending |
| O5 | Nov 3–4 | `participant-join` function; presence and connection status on `/operator` | 🛠 Phase A of `LOBBY_GAME_FLOW.md` implemented 2026-10-30: landscape `/join/`, name confirmation separated from portal entry (`enter`), Broadcast lobby, projector station lobby. Earlier QR sprint: `participant_devices` table, `participant-join` (lookup/confirm/resume), operator `release` correction, `/join/` page, lobby QR, operator device panel. TC-001–006 covered by unit, HTTP, and mocked-browser tests; RLS covered by `test:db`. Live phone test pending deployment |
| O6 | Nov 3–7 | Stage screens inside `/display` and controls inside `/operator` (S4–S5) | Stage 1 and Stage 2 playable across two browsers |

O1–O5 replace the generic M2–M3 tasks (Section 16.2) and keep their dates. Blockers: backend approval and account, plus the operator authentication mechanism (Section 16.3, due Oct 31).

## 20. Stage 3 Implementation Plan — The Missing Final Station (updated 2026-10-29)

**Status:** ✅ Specification approved. Stage 3 P0 is part of the release (Section 14).

### 20.1 Reconciliation with the repository

| Area | Current | Reuse / change |
|---|---|---|
| Event log, replay, `commandId`, persistence | Done (S1) | Reuse for Stage 3 commands |
| Stage modes | `select`, `sequence` | Add `escape` |
| EXP in Stage 3 | Allowed (boss prototype counts awards as hits) | Reject `GRANT_EXP` in `escape` stages |
| Boss prototype | `publicView.boss`, `BossPanel` | Keep untouched (removal = D11); production config keeps it until Stage 3 screens replace it |
| Train travel | Bus scene and `#/train` demo (`src/design3/sceneTrain.ts`) | Reuse the train demo for Stage 3 travel steps |
| Content | Stage 3 demo quiz questions | Replaced by an `EscapeScript` when the Stage 3 screens ship |
| Server authority, `/operator`, `/display` | Not started (O1–O5) | Required for P0 synchronization |

### 20.2 Content and state model (implemented in S3-E1)

- `EscapeScript`: steps (12-step flow), chapters, investigation objects, evidence (`origin`: story / verified / placeholder), puzzles (type, prompt, evidence IDs, `requiresPuzzleIds`, accepted answers, hints, solution path, `required`, `major`).
- `validateEscapeScript`: errors and design-target warnings (FR-044); `isScriptFinal` is false while placeholders exist.
- State `escape`: step index, investigated objects, evidence, hint levels, attempts, solved puzzles.
- Commands:
  - `ESCAPE_ADVANCE { toStep }`
  - `ESCAPE_INVESTIGATE { objectId }`
  - `ESCAPE_REVEAL_EVIDENCE { evidenceId }`
  - `ESCAPE_SELECT_PUZZLE { puzzleId }`
  - `ESCAPE_REVEAL_HINT { puzzleId, level }`
  - `ESCAPE_SUBMIT_ANSWER { puzzleId, answer }` (correctness fixed in the event)
  - `ESCAPE_REVEAL_SOLUTION { puzzleId }`
- Public projection without answers, solution paths, unrevealed hints, or future chapter data.

### 20.3 Phased checklist

| Step | Dates | Work | Done when |
|---|---|---|---|
| S3-E1 | Oct 29–30 | Engine core: model, validator, commands, public view, labeled fictional sample script (TDD) | Unit tests TC-084–TC-097 pass |
| S3-E2 | Nov 4–5 | Stage 3 operator controls in `/operator` | Full sample run from the operator screen |
| S3-E3 | Nov 5–8 | `/display` Stage 3: travel (reusing the train demo), obstacle, investigation hotspots, evidence inventory, puzzle UI, result, ending | Sample run on two screens |
| S3-E4 | Nov 5–9 | Real script import, validator report and preview, independent solve review (TC-083) | Validator passes with no placeholders |
| S3-E5 | Nov 9–10 | Integrated three-stage run and timing check | Within the agreed time budget |

### 20.4 Decisions required

| ID | Decision | Needed by |
|---|---|---|
| D7 | ✅ Resolved: Stage 3 is P0 | — |
| D8 | Who writes the three chapter puzzles, and the verified church/member material (photos with consent, schedules, anecdotes) | Script by Nov 5 |
| D9 | ✅ Resolved: the operator submits the group's answer; the game validates it | — |
| D10 | Time budget: the concept shows about 4 + 5 + 5 minutes; the whole event was planned at 35–45 minutes | Nov 3 |
| D11 | Removal of the boss HP prototype | Any time; not blocking |
| D12 | Art production for three investigation scenes, close-ups, and the ending (code-drawn pixel art vs licensed PNG assets) | Nov 3 |

### 20.5 Schedule risk

Stage 3 P0 adds about 5–6 development days (operator controls, display screens, content tooling, art) to a plan that already fills Nov 3–9 with Stage 1/2 screens and the backend. This is feasible only if:

- the backend is approved by Oct 31
- the puzzle script and verified material arrive by Nov 5
- scene art uses one simple layered style (static pixel backgrounds with interactive DOM hotspots)

Reliability (Section 18.6) and Stage 3 P0 come before any P1 effect. Reducing P0 scope requires approval and will be proposed with alternatives first, never silently.
