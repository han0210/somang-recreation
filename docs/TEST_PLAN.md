# Test Plan

## 1. Testing Objective

Verify that Patience of hope operates reliably during a live event with 10–20 participants.

Testing must prioritize scoring correctness, operator control, identity matching, synchronization, and recovery.

## 2. Test Categories

- Unit tests
- Integration tests
- End-to-end tests
- Multi-client synchronization tests
- Visual layout tests
- Performance tests
- Recovery tests
- Operator rehearsal tests

## 3. Participant Registration Tests

### TC-001 — Valid Registration

Given a registered participant enters the correct name, the correct character must be shown.

### TC-002 — Unknown Name

An unregistered name must not be silently associated with another participant.

### TC-003 — Whitespace Normalization

Names with harmless whitespace differences must resolve consistently.

### TC-004 — Duplicate Registration

Repeated attempts to join as the same participant must not create duplicate progression records.

### TC-005 — Reconnection

A participant who reloads or reconnects must retain the correct identity, character, level, and EXP.

### TC-006 — Ambiguous Name

Duplicate registered names must trigger an explicit resolution process.

## 4. Operator Authorization Tests

### TC-007 — Game Start Permission

An authorized operator can start the game.

A participant client cannot start the game, including by directly requesting protected backend operations.

### TC-008 — EXP Permission

Only authorized operator commands can modify EXP.

### TC-009 — Advance Permission

Participant clients cannot advance questions or stages.

### TC-010 — Answer Reveal Permission

Participants cannot reveal hidden official answers.

## 5. Quiz Flow Tests

### TC-011 — Question Display

The projector shows the correct active question.

### TC-012 — Hidden Answer

The answer remains hidden before the operator reveals it.

### TC-013 — Answer Entry

The operator can enter and modify the answer as permitted by the current phase.

Since 2026-10-29 this applies to live-entered questions. Stages 1 and 2 use prepared answers (TC-051, TC-055).

### TC-014 — Answer Reveal

The official answer becomes visible only after an authorized reveal command.

### TC-015 — No Correct Recipient

The operator can advance without awarding EXP.

### TC-016 — Multiple Correct Recipients

Multiple eligible participants can receive EXP for the same question.

## 6. EXP and Level Tests

### TC-017 — Single Award

One valid award increases the intended participant's EXP by the configured amount.

### TC-018 — Rapid Double Click

Rapid repeated clicks do not produce duplicate EXP.

### TC-019 — Network Retry

Retransmitting the same award command does not duplicate the transaction.

### TC-020 — Undo

Undo reverses the correct award and recalculates the derived level.

### TC-021 — Double Undo

Repeated reversal requests do not subtract EXP twice.

### TC-022 — Level Boundary

EXP near a level threshold is calculated correctly.

### TC-023 — Ranking Consistency

Ranking is based on authoritative state and reflects award reversals.

## 7. Train and Stage Tests

### TC-024 — Game Start Animation

The train begins moving only after the operator starts the game.

### TC-025 — Question Stop

The train remains stopped while a question is active.

### TC-026 — EXP Without Departure

An EXP award must not trigger travel.

### TC-027 — Next Question

The operator's Next Question command triggers the intended travel transition.

### TC-028 — Repeated Advance

Repeated or delayed advance commands must not skip questions.

### TC-029 — Stage Transition

Stage 1 and Stage 2 load their correct environments and question sets.

### TC-030 — Animation Failure

A rendering or animation failure must not duplicate or erase gameplay transactions.

## 8. Multi-Client Tests

### TC-031 — Twenty Clients

Twenty clients join the same session without identity collisions.

### TC-032 — Consistent EXP

All connected interfaces eventually display the same authoritative EXP after successful transactions.

### TC-033 — Out-of-Order Messages

Stale updates do not overwrite newer game state.

### TC-034 — Projector Reload

Reloading the projector does not restart the game.

### TC-035 — Operator Reload

Reloading the operator dashboard restores the current game session.

### TC-036 — Temporary Disconnection

Disconnected clients recover the correct state after reconnection.

## 9. Visual Validation

### TC-037 — Ten Characters

The train layout remains readable with ten participants.

### TC-038 — Fifteen Characters

The train layout remains readable with fifteen participants.

### TC-039 — Twenty Characters

The train layout remains readable with twenty participants.

### TC-040 — Character Highlight

The correct recipient is visually distinguishable without excessive effects.

### TC-041 — Korean Typography

Korean questions, names, and "소망부" lettering render correctly.

### TC-042 — Projector Readability

Question text remains readable at the intended projector resolution and viewing distance.

### TC-043 — Pixel Consistency

Sprites do not show unacceptable blurring, scaling artifacts, or inconsistent pixel density.

### TC-047 — Projector Safe Area (🟡 Proposed)

On the actual event display, the full train (including the first and last carriages) and all text stay inside the visible area. Check the display's overscan or "fit to screen" setting during rehearsal.

### TC-048 — Integer Pixel Scaling (🟡 Proposed)

On the actual event display resolution, sprites are scaled by an integer factor or show no visible uneven pixels.

## 10. Content and Privacy Tests

### TC-044 — Approved Personal Content

Only approved names, photographs, and character likenesses appear in production content.

### TC-045 — Missing Image

Missing question or character images show a safe fallback.

### TC-046 — Private Data Exposure

Participant clients do not receive unnecessary sensitive administrative data.

## 11. Event Rehearsal

A complete rehearsal should include:

1. Starting a new session
2. Displaying the QR code
3. Joining with multiple phones
4. Matching personalized characters
5. Starting the game as operator
6. Playing Stage 1
7. Playing Stage 2
8. Awarding EXP
9. Undoing an incorrect award
10. Advancing questions
11. Recovering after a projector reload
12. Recovering after a temporary connection failure
13. Completing the approved final stage (if Stage 3 is approved)
14. Displaying final results and running the approved prize mechanism
15. Starting the emergency fallback mode (only if approved, see DEVELOPMENT_PLAN.md Section 16.6)

## 12. Severity Levels

### Critical

- EXP corruption
- Unauthorized score changes
- Session loss
- Incorrect participant identity
- Inability to advance the game

### Major

- Broken question rendering
- Incorrect synchronization
- Unrecoverable operator mistake
- Missing essential characters

### Minor

- Decorative animation defects
- Cosmetic spacing issues
- Nonessential visual inconsistencies

## 13. Release Criteria

A release candidate must satisfy:

- No unresolved critical defects
- Reliable EXP accounting
- Successful operator authorization tests
- Working reconnect and restore paths
- Successful twenty-client test
- Acceptable projector readability
- Complete end-to-end rehearsal

## 14. Test and Rehearsal Schedule

Confirmed dates: release candidate and feature freeze on 2026-11-12, full rehearsal on 2026-11-13, event on 2026-11-14.

| Date | Activity | Test cases |
|---|---|---|
| Oct 29–30 | Unit tests for command IDs, answer entry, live question entry, view split | TC-012–023 |
| Oct 31–Nov 1 | Backend authorization and concurrency tests | TC-007–011, TC-018–019, TC-021 |
| Nov 2–3 | Joining, reconnection, 20 simulated clients, stale messages | TC-001–006, TC-031–036 |
| Nov 4–5 | Train scene and real-display readability | TC-024–028, TC-037–043, TC-047–048 |
| Oct 30–31 | Stage engine and content modules (unit) | TC-049–053, TC-055–056, TC-060–062 |
| Nov 3–7 | Stage 1 and Stage 2 screens | TC-054, TC-057–059, TC-063 |
| Nov 6–8 | Stage content and results | TC-029, TC-044–046, ranking checks, content validator on real data |
| Nov 9 | Animation-failure and recovery tests | TC-030, TC-034–036 |
| Nov 10 | Full automated end-to-end run; real phones on the venue-like network | All P0 cases |
| Nov 11 | Mini rehearsal with the operator and a few participants | Section 11 steps 1–12 |
| Nov 12 | Release gate: Section 13 criteria; production deployment check | Release criteria |
| Nov 13 | Full rehearsal at the venue if possible; critical fixes only, each followed by a re-run of the affected tests | Section 11 |
| Nov 14 | Smoke test before doors open: QR join with two phones, one award and Undo on a test session, projector reload | TC-001, TC-017, TC-020, TC-034 |

Rules after the feature freeze:

- Only Critical defects (Section 12) may be fixed on Nov 13.
- Every fix is followed by the unit tests and the affected end-to-end cases.
- The event session is created fresh on Nov 14; rehearsal data is not reused.

## 15. Test Status

🛠 These are planned test cases.

No test result should be marked as passed until it has been executed against the actual application and its result recorded.

## 16. Stage 1 and Stage 2 Tests (added 2026-10-29)

All cases below are planned; none has been run. Unit cases use TDD (test first).

### TC-049 — Crossword Data Validation (unit)

Invalid puzzles are rejected: an entry outside the grid, conflicting letters at a shared cell, duplicate number and direction, two numbers on one start cell, duplicate question IDs, an empty answer.

### TC-050 — Entry Selection (unit)

`SELECT_QUESTION` succeeds for an unrevealed entry of the current stage and fails for a revealed entry, another stage's question, or an unknown ID.

### TC-051 — Answer Confirmation (unit)

Confirming an entry adds it to the revealed set, does not award EXP, and does not change the selection or stage.

### TC-052 — Hidden Crossword Letters (unit)

The public crossword view contains no letters of unrevealed entries; shared cells show a letter only if a revealed entry covers them.

### TC-053 — Reveal Persistence (unit)

Replaying the event log restores every revealed entry; the reveals stay until Stage 1 ends.

### TC-054 — Reveal Persistence on Reload (integration)

Reloading the projector and the operator screen keeps the revealed cells, the selection, and the progress count.

### TC-055 — Hidden Correct Option (unit)

The public Stage 2 view contains all four options but not the correct option before the reveal.

### TC-056 — Multiple-Choice Reveal (unit)

The reveal exposes the correct option, does not award EXP, and does not advance.

### TC-057 — Shared Scoring (unit and integration)

An award, a duplicate attempt, and an Undo behave identically for a crossword entry and a multiple-choice question; levels and ranking match on every screen.

### TC-058 — No Operator Controls on the Projector

The Stage 1 and Stage 2 projector screens contain no input fields or operator buttons.

### TC-059 — Display Groups

Rosters of 10/10, 6/12, 12/6, and 0/8 render each participant on its own side with character, name, level, and EXP. Nobody is moved to the other side. No team totals appear.

### TC-060 — Individual Ranking (unit)

`displayGroup` has no effect on ranking or levels.

### TC-061 — Informational Timer (unit)

Default 30 seconds; the timer starts only on an operator command; start, pause/stop, and reset work and survive replay. When the timer reaches zero the projector shows "Time Up" and nothing else changes: no EXP change, no rejected award, no question advance.

### TC-062 — Stage Transition (unit)

`START_STAGE` accepts only the next stage; Stage 1 starts with no selection; Stage 2 starts with its first question; awards from Stage 1 remain.

### TC-063 — Approved Composition (visual)

Screenshots of the Stage 1 and Stage 2 screens at 1920×1080 are compared side by side with the approved references for element placement, proportions, and hierarchy. Readable Korean text from the back of the room.

### TC-064 — Crossword Rollback with Shared Letters (unit)

Reveal two crossing entries, hide one: the shared cell keeps its letter, the hidden entry's other cells are blank again, and EXP is unchanged. Replay gives the same result.

### TC-065 — Stage Departure (unit)

`NEXT_QUESTION` within a stage never changes the stage. Completing a stage (Stage 1: last crossword entry; Stage 2: last question revealed, then `NEXT_QUESTION`) moves to the inter-stage lobby (`transit`) exactly once; only `START_STAGE` for the next stage changes the stage. A repeated `START_STAGE` for the same stage is rejected. (Revised 2026-11-06; see TC-098–TC-110.)

### TC-066 — Command Idempotency (unit)

Dispatching the same `commandId` twice records one event and returns the original result; this holds for `GRANT_EXP`, `REVOKE_GRANT`, `NEXT_QUESTION`, and `START_STAGE`, and after replay.

### TC-067 — Image Question Layout (visual)

Image-based Stage 2 questions keep the four options readable at 1920×1080; a missing image shows the fallback.

### TC-068 — Crossword Preview (manual)

The preview shows the board, numbers, directions, answers, and validation errors for the prepared content before it is finalized.

Reliability cases that also apply to the Stage 1 and Stage 2 screens: TC-005, TC-019, TC-031–TC-036.

## 17. Operator Observer Mode Tests (added 2026-10-29)

All planned; none run yet unless stated.

### TC-069 — Operator Access Without Registration

The operator signs in and runs the game without the QR flow; the participant roster and participant count are unchanged.

### TC-070 — Operator Exclusion

The operator never appears in the roster, the display, rankings, winner selection, or prize drawings, and has no EXP or level.

### TC-071 — Operator-Only Command Authorization

Every game command succeeds only with a valid operator session; expired or missing sessions are rejected by the server.

### TC-072 — Unauthorized Command Rejection

Participant and display connections calling the command endpoint or writing to backend tables directly are rejected for every command type.

### TC-073 — Display Answer Confidentiality

Before a reveal, the display's network messages, stored state, and JavaScript bundle contain no answers, correct options, or crossword letters; after the reveal only the revealed content appears.

Status (2026-10-29): bundle part automated by `npm run check:public-bundle` (passes for `/display`) and `src/display/importBoundary.test.ts`. Network and server parts are pending the backend.

### TC-074 — Real-Time Synchronization

`/operator` and `/display` in two different browsers (and on two devices) show the same state within one second after each command.

### TC-075 — Restoration After Refresh or Reconnection

Refreshing or disconnecting either screen restores the current stage, question, crossword reveals, timer, EXP, and ranking.

### TC-076 — Duplicate Command Prevention

Retrying a command with the same `commandId` (including after a network timeout) applies it once. Engine level: ✅ unit-tested in S1 (`src/game/stageFlow.test.ts`); server level: planned.

### TC-077 — EXP Award and Undo Through the Server

Award, duplicate award, and Undo behave as TC-017–TC-021 when issued from `/operator` through the server, and the display updates accordingly.

### TC-078 — Extended Display Setup

On a MacBook in extended-display mode, `/display` runs fullscreen on the external screen while `/operator` stays on the built-in screen; no operator UI is visible on the external screen.

## 18. Stage 3 Tests (updated 2026-10-29)

Unit cases are written before implementation (TDD).

| ID | Requirement | Level |
|---|---|---|
| TC-084 | 12-step progression in order; explicit target step; no skipping | Unit |
| TC-085 | Obstacle stays until the chapter's required puzzles are solved; train state per step | Unit |
| TC-086 | Investigation object selection: current chapter only, once, reveals its evidence | Unit |
| TC-087 | Evidence persists across chapters and replay | Unit |
| TC-088 | Cross-chapter dependencies enforced by the content validator (Chapter 2 uses Chapter 1; Chapter 3 uses Chapters 1 and 2; no future evidence) | Unit |
| TC-089 | Answer validation with normalization; correctness fixed in the event; tampered events skipped on replay | Unit |
| TC-090 | Wrong answer: failure response, retry, nothing lost, no EXP change | Unit |
| TC-091 | Hints revealed one level at a time; never above the hint count; no lock | Unit |
| TC-092 | Server-side operator authorization for Stage 3 commands | Server (with TC-071–072) |
| TC-093 | Public projection contains no answers, solution paths, unrevealed hints, or future chapter data | Unit + TC-073 |
| TC-094 | Reconnection restores the step, evidence, hints, and solved puzzles | Unit (replay) + TC-075 |
| TC-095 | Duplicate `commandId` for Stage 3 commands applied once | Unit |
| TC-096 | `GRANT_EXP` rejected in Stage 3; Stage 1/2 EXP and ranking unchanged | Unit |
| TC-097 | Finale: ending reachable only after Chapter 3; `FINISH_GAME` leads to the final ranking | Unit |
| TC-083 | Independent solve review of every puzzle (kept from the earlier plan) | Manual |
| TC-081 | No failure state (kept) | Unit |

TC-079, TC-080, and TC-082 are merged into TC-088, TC-096, and TC-087/TC-094.

## Inter-stage lobby (added 2026-11-06)

Tests: `src/game/interStage.test.ts`, `src/server/interStageJoin.test.ts`, `src/projector/transitLobby.test.ts`, `src/lobby/lobbySync.test.ts` (scenes), `src/lobby/geometry.test.ts` (scene), `src/join/joinController.test.ts` (inter-stage), plus the updated Stage 1/2 flow tests. Visual: a mock-server browser harness run during development (`lab/transit.cjs`, not in the repository) at 1920 × 1080, 1366 × 768, and phone landscape 844 × 390 and 915 × 412.

| ID | Check | Type |
|---|---|---|
| TC-098 | Stage 1 completion moves everyone to the Stage 1 → 2 lobby once; no exit interaction; no question in the public state | Unit |
| TC-099 | Stage 2 completion moves everyone to the Stage 2 → 3 lobby; entrance label 사라진 종착역 | Unit |
| TC-100 | Individual entry (`ENTER_STAGE`) changes only that participant; duplicates rejected; the first entrant does not start the next stage | Unit + Server |
| TC-101 | Only the operator starts the next stage (`START_STAGE` 403 for non-operators; `ENTER_STAGE` rejected from `game-command`) | Server |
| TC-102 | Participants still in the lobby are brought into the next stage and can be awarded | Unit |
| TC-103 | Questions, scoring, timers, and `BEGIN_STAGE` rejected in the lobby; Undo still works | Unit |
| TC-104 | Scores, ranks, characters persist; replay gives the same state; duplicate `commandId` applied once | Unit |
| TC-105 | Late arrival: first connection in the lobby starts there and becomes a participant on entry; first connection during a stage joins that stage (never a completed stage) | Unit + Server |
| TC-106 | Reconnection keeps identity, score, and an already entered location | Server |
| TC-107 | Movement messages are separated by scene; positions of the initial lobby never appear in the inter-stage lobby | Unit |
| TC-108 | Projector stays on the shared lobby with mixed locations, does not follow the first entrant, switches only on the operator's start; refresh does not replay entries | Visual |
| TC-109 | Initial lobby and boarding unchanged (existing TC-001–TC-006 and lobby tests) | Unit + Visual |
| TC-110 | No inter-stage lobby after the final stage; `FINISH_GAME` unchanged | Unit |
| TC-111 | Logic, sync, and server modules do not depend on lobby artwork (background replaceable) | Unit (`src/lobby/artBoundary.test.ts`) |
| TC-112 | 20-phone simulation: message rate, delayed/duplicated/out-of-order messages, projector reopen recovery (simulated, not real devices) | Unit (`src/lobby/lobbyLoad.test.ts`) |
| TC-113 | Late entry request arriving after the next stage started records nothing new | Server |
