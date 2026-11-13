# Functional Requirements

## 1. Purpose

This document defines the required application behavior for Patience of hope.

Feature status indicates product approval, not implementation completion.

## 2. Participant Registration

### FR-001 — QR Code Joining

**Status:** ✅ Confirmed

The lobby displays a QR code linking to the participant joining interface.

**Acceptance Criteria**

- The QR code opens the correct session.
- Participants can join using smartphones.
- Invalid or expired sessions are handled safely.

### FR-002 — Manual Name Entry

**Status:** ✅ Confirmed

Participants manually enter their names.

**Acceptance Criteria**

- The system accepts Korean names.
- Input whitespace is normalized.
- Registered names can be matched to character records.
- Unknown names receive a clear error message.

### FR-003 — Character Matching

**Status:** ✅ Confirmed

A registered name maps to a pre-created pixel character.

**Acceptance Criteria**

- Matching uses registered participant data.
- The correct character preview appears.
- The participant can confirm the character.
- A unique participant ID is associated with the session.

### FR-004 — Train Boarding

**Status:** ✅ Confirmed

After confirmation, a participant's character boards the train.

**Acceptance Criteria**

- The projector receives the join update.
- No duplicate character appears after reconnecting.
- The character remains associated with the participant's EXP.

### FR-005 — Duplicate Identity Handling

**Status:** 🟡 Proposed

Detect duplicate and ambiguous registrations.

**Acceptance Criteria**

- Duplicate names do not silently create duplicate records.
- Existing participant progress remains unchanged.
- An unresolved identity conflict requires an explicit resolution path.

## 3. Game Control

### FR-006 — Operator Game Start

**Status:** ✅ Confirmed

Only the operator can start the game.

**Acceptance Criteria**

- Participants cannot issue start commands.
- The backend validates operator authorization.
- The operator starts the game from `/operator` without registering as a participant (FR-037).
- The projector transitions from lobby to gameplay.
- The game can start before every registered member has joined.

### FR-007 — Question Display

**Status:** ✅ Confirmed

The current question appears on the projector when the train arrives. The question is displayed before the operator enters the answer.

**Acceptance Criteria**

- The correct question is displayed.
- The train remains stopped.
- The answer is not unintentionally exposed.
- Images are displayed when the question includes media.

### FR-008 — Operator Answer Entry

**Status:** ✅ Confirmed for live-entered questions (FR-020); replaced by prepared answers in Stages 1 and 2 (latest decision, 2026-10-29)

The operator enters the answer after the question is displayed and participants respond verbally.

In Stage 1 the operator confirms the prepared answer of the selected crossword entry (FR-029). In Stage 2 the operator reveals the prepared correct option (FR-031). 🟡 Proposed: the operator may correct a prepared Stage 2 answer before the reveal if the content contains a mistake.

**Acceptance Criteria**

- The question is visible before answer entry.
- The entry field is available only to the operator.
- The answer stays hidden from participants until revealed.
- The operator can correct a typing mistake.

### FR-009 — Answer Reveal

**Status:** ✅ Confirmed

The operator explicitly reveals the answer.

**Acceptance Criteria**

- The projector displays the confirmed answer.
- The reveal does not automatically award EXP.
- The reveal does not advance the question.

## 4. EXP and Character Progression

### FR-010 — Click-to-Award EXP

**Status:** ✅ Confirmed

The operator clicks a participant's character or name to award EXP.

**Acceptance Criteria**

- The correct participant receives EXP.
- The configured amount is applied.
- Updated EXP appears across connected interfaces.
- A brief visual effect highlights the recipient.

### FR-011 — Duplicate Award Prevention

**Status:** ✅ Confirmed

The same participant must not receive the same award twice for one question.

**Acceptance Criteria**

- Rapid repeated clicks do not create duplicate awards.
- Duplicate network requests do not create duplicate awards.
- The operator receives clear feedback.

### FR-012 — Multiple Correct Participants

**Status:** ✅ Confirmed

A question can award EXP to multiple participants.

**Acceptance Criteria**

- Each eligible recipient may be selected.
- Each recipient is awarded at most once by default.
- The question remains active until the operator advances.

### FR-013 — Undo EXP

**Status:** ✅ Confirmed

The operator can reverse an incorrect EXP award.

**Acceptance Criteria**

- EXP is restored correctly.
- The derived level updates consistently.
- The reversal appears on all screens.
- The same command is not reversed multiple times.

### FR-014 — Level Calculation

**Status:** ✅ Required; ⏳ formula undecided; 🟡 proposed formula `1 + floor(exp / 100)` (see RULES.md Section 7)

Levels are derived from accumulated EXP.

**Acceptance Criteria**

- A single documented formula is used across all interfaces.
- Undo operations recalculate levels correctly.
- Rankings use the same authoritative data.

### FR-015 — Level-Up Animation

**Status:** ✅ Confirmed

A special animation plays when a participant gains a level.

**Acceptance Criteria**

- Only the relevant participant is highlighted.
- The effect is brief and visually clear.
- Animation errors cannot alter EXP totals.

## 5. Train and Stage Progression

### FR-016 — Operator-Controlled Stage Start

**Status:** ✅ Confirmed (revised 2026-11-14: direct transition, no inter-stage lobby)

The next stage starts from the operator's stage completion (Stage 1 「Stage 1 완료」, Stage 2 last 「다음」): the projector plays the completion animation → blackout → next-stage arrival, and the operator presses 게임 시작 (`BEGIN_STAGE`) on the briefing. 「복구: STAGE n 수동 시작」 (`START_STAGE`) remains for recovery only. The train travels from left to right with the locomotive facing right; it remains part of the world (initial boarding, lobby and completion artwork) but no longer carries participants into the next stage.

✅ D1 (2026-10-29): no train movement occurs between individual questions; small decorative train elements in the approved stage screens may remain. Earlier wording that the train "departs" between stages, or departs automatically after completion, is superseded by FR-050.

**Acceptance Criteria**

- EXP awards never start a stage.
- Repeated advance commands do not skip questions or repeat a transition.
- Stage completion is recorded once and moves everyone directly into the next stage (2026-11-14; the inter-stage lobby of FR-050 is retired, old logs still replay).
- No train movement occurs between questions of the same stage.

### FR-017 — Stage Transitions

**Status:** ✅ Confirmed

The game supports multiple stages with distinct visual environments.

**Acceptance Criteria**

- Stage 1 uses the Forest of Prayer theme.
- Stage 2 uses the Library of Memories theme.
- Stage 3 uses the escape-room format (FR-043); its details remain configurable until approved.
- The operator controls progression.

## 6. Quiz Content Management

### FR-018 — Question Registration

**Status:** ✅ Confirmed

Questions can be prepared before the event.

**Acceptance Criteria**

- Questions belong to stages.
- Text and supported media references can be saved.
- Question order is preserved.
- The operator can view questions before the session.

### FR-019 — Image Questions

**Status:** ✅ Confirmed for Stage 2

Questions may include approved photographs.

**Acceptance Criteria**

- Images load on the projector.
- Aspect ratios are preserved.
- Missing images display a safe fallback.
- Unauthorized private material is not exposed.

### FR-020 — Live Question Entry

**Status:** ✅ Confirmed

The operator may add a question during the event.

**Acceptance Criteria**

- Adding a question does not reset the session.
- The new question is assigned to the correct stage.
- Existing EXP and progress are preserved.

## 7. Rankings and Awards

### FR-021 — Ranking Calculation

**Status:** ✅ Ranking required; 🛠 shared ranking for ties preserved (pending verification); ⏳ effect of ties on prizes undecided

Tied scores share the same rank (1, 1, 3). See RULES.md Section 8.

**Acceptance Criteria**

- Rankings use authoritative participant progression.
- Tied participants receive the same rank, and the next rank skips the shared positions.
- Tie handling is deterministic.
- Undo actions update rankings consistently.

### FR-022 — Award Ceremony

**Status:** ⏳ Undecided

The system will support an award presentation after the final stage.

The exact drawing or prize allocation policy requires approval.

### FR-027 — Stage 1 Name Masking

**Status:** 🛠 Preserved code; no longer used by Stage 1 (Stage 1 became a crossword on 2026-10-29). Removal requires approval.

Name-guessing questions hide part of the approved name and reveal it progressively through hints. The exact behavior is documented in RULES.md Section 9.

**Acceptance Criteria**

- Hidden positions do not change after a reload or on another screen.
- Hints never reveal the whole name.
- The full name appears only after the operator reveals the answer.

## 8. Reliability and Operations

### FR-023 — Reconnection

**Status:** ✅ Required

A participant reconnecting must retain their character and progression, and recovers the location that matches the current shared phase (initial lobby, inter-stage lobby or waiting, or the current stage). A participant who already entered the next stage is not returned to the lobby (2026-11-06).

### FR-024 — Persistent State

**Status:** ✅ Required

The official game state survives client reloads.

### FR-025 — Operator Recovery

**Status:** 🟡 Proposed

Provide a clear recovery path for interrupted sessions and accidental actions.

### FR-026 — Read-Only Projector

**Status:** ✅ Confirmed; detailed by FR-039 (`/display`) on 2026-10-29

The public display must not expose privileged game controls.

## 9. Deferred Features

Do not build these without further approval:

- Real-time AI character generation
- Direct character movement controls
- Full 3D environments
- Complex physics-based gameplay
- Automatic verbal-answer recognition
- Unapproved Stage 3 boss mechanics
- Unapproved EXP bonuses or penalties
- Automatic crossword puzzle generation
- Team scores, team rankings, team rewards, or team victory conditions
- Timer-driven penalties, bonuses, or question advancement

## 10. Implementation Verification

🛠 All functional requirements must be checked against the actual repository.

A confirmed requirement is not automatically a completed feature.

### Baseline status (reviewed 2026-10-29, commit `7330095`)

Method: code inspection, unit tests (`npm test`), and earlier browser screenshots of the local build. "Local" means the operator and projector screens on one computer, synchronized through `BroadcastChannel` and `localStorage`; there is no backend.

| ID | Status | Notes |
|---|---|---|
| FR-001 QR joining | Not implemented | Lobby shows a placeholder box only |
| FR-002 Name entry | Not implemented | No participant screen |
| FR-003 Character matching | Not implemented | Characters are generated placeholders |
| FR-004 Train boarding | Partial | Operator can toggle boarding; no participant flow; production scene is still a bus |
| FR-005 Duplicate identity | Not implemented | |
| FR-006 Operator start | Partial | Engine rejects a second start; no server-side authorization |
| FR-007 Question display | Partial (local) | Shown after the arrival animation; image fallback missing |
| FR-008 Answer entry | Not implemented | Answers are pre-registered in `src/data/questions.ts` |
| FR-009 Answer reveal | Implemented (local) | Answer excluded from the public view (unit-tested); answers still ship in the client bundle |
| FR-010 Click-to-award | Implemented (local) | |
| FR-011 Duplicate prevention | Partial | Rapid clicks rejected by the engine; no command IDs for network retries |
| FR-012 Multiple recipients | Implemented (local) | Unit-tested |
| FR-013 Undo | Implemented (local) | Double undo rejected; unit-tested |
| FR-014 Level calculation | Implemented with proposed placeholder formula | |
| FR-015 Level-up animation | Implemented (local) | Bus scene; train only in the demo route `#/train` |
| FR-016 Departure | Implemented (local) | Bus scene; train only in the demo route |
| FR-017 Stage transitions | Partial | Stage 3 uses an unapproved castle/boss prototype |
| FR-018 Question registration | Partial | Source-file data only |
| FR-019 Image questions | Partial | No missing-image fallback |
| FR-020 Live question entry | Not implemented | |
| FR-021 Ranking | Implemented (local) | Shared ranking; unit-tested |
| FR-022 Award ceremony | Not implemented | A prototype final-ranking screen exists |
| FR-023 Reconnection | Implemented | Name re-entry with the stored device token; location derived from the public state (2026-11-06) |
| FR-024 Persistent state | Partial | Event log in the operator browser's `localStorage` only |
| FR-025 Operator recovery | Partial | Reset and Undo only |
| FR-026 Read-only projector | Partial | Projector has no controls; routes have no access control |
| FR-027 Name masking | Implemented (local) | Unit-tested |

## 11. Stage 1 and Stage 2 Requirements (added 2026-10-29)

Each requirement lists two separate statuses: **Design** (is the behavior or visual approved?) and **Implementation** (does the repository have it?). None of these requirements is implemented yet.

### FR-028 — Crossword Puzzle Data

**Design:** ✅ Confirmed · **Implementation:** Not started

Stage 1 uses one manually prepared puzzle: grid size, and for every entry its number, direction, start cell, answer, and clue.

**Acceptance Criteria**

- The board is rendered only from prepared puzzle data; nothing is generated automatically.
- A validation step rejects invalid data before the event: out-of-bounds entries, conflicting intersections, duplicate question IDs, malformed answers (empty, spaces, or non-Hangul-syllable characters), duplicate number and direction, and different numbers on one start cell.
- Each answer cell holds one Korean syllable.
- D2 (provisional): about 10×10 cells and 12–15 entries to start; the final size fits valid intersections.
- A crossword preview (development route) shows the board, numbers, and answers so the content can be checked before it is finalized.
- The approved mockup is never used as a source of answers or cell positions.

### FR-029 — Crossword Entry Selection and Confirmation

**Design:** ✅ Confirmed · **Implementation:** Not started

**Acceptance Criteria**

- The operator selects an entry by number and direction.
- The projector highlights the selected cells and shows the clue with a label such as "가로 3번".
- Answer letters are not in the public data before confirmation.
- Confirming reveals the entry's cells; the confirmation does not award EXP or advance the game.
- Awarding EXP uses FR-010–FR-013 with the entry as the question.

### FR-030 — Persistent Crossword Reveals

**Design:** ✅ Confirmed · **Implementation:** Not started

**Acceptance Criteria**

- Revealed entries stay visible until the end of Stage 1.
- Reveals are restored after a projector or operator reload.
- Progress shows revealed entries out of total entries.

### FR-031 — Stage 2 Multiple-Choice Questions

**Design:** ✅ Confirmed · **Implementation:** Not started

**Acceptance Criteria**

- Each question has a prompt, exactly four numbered options, and one correct option.
- The four options are visible from the start; the correct option is not in the public data before the reveal.
- The reveal highlights the correct option and does not award EXP or advance the game.
- ✅ D3: text-only and image-based questions are both supported. An image question shows the image in the central question area with four readable options below. A missing image shows a safe fallback (FR-019).

### FR-032 — Participant Display Groups

**Design:** ✅ Confirmed · **Implementation:** Not started

**Acceptance Criteria**

- Every participant has `displayGroup: 'left' | 'right'` in the prepared roster.
- Left is labeled "형제" and right "자매"; the labels are display text only.
- Each participant shows an individual character, name, level, and EXP progression.
- Uneven group sizes render without moving anyone to the other side.
- No team totals, team rankings, or team results exist anywhere.
- ✅ D6: up to ten per group in the approved layout. An overflow layout is prepared only if the actual roster requires more than ten on one side.

### FR-033 — Informational Timer

**Design:** ✅ Confirmed (D4, 2026-10-29) · **Implementation:** Engine done and unit-tested (S1, `src/game/timer.ts`); screens not started

**Acceptance Criteria**

- The timer is shown in the HUD for Stages 1 and 2. The default duration is 30 seconds.
- It starts only when the operator starts it; the operator can start, pause or stop, and reset it.
- At zero the projector shows "Time Up" (시간 종료).
- Reaching zero changes only the timer display.
- The timer never changes EXP, never blocks an award, and never advances a question.
- After a reload the timer shows the same remaining time (it is derived from a recorded start time).

### FR-034 — Projector Without Operator Controls

**Design:** ✅ Confirmed · **Implementation:** Not started for the new stage screens (the current projector has no controls)

**Acceptance Criteria**

- The Stage 1 and Stage 2 projector screens contain no input fields or operator buttons.
- The answer-input area shown in the Stage 1 mockup is not reproduced on the projector.

### FR-035 — Shared Scoring Across Stages

**Design:** ✅ Confirmed · **Implementation:** Engine exists; stage integration not started

**Acceptance Criteria**

- Stages 1 and 2 use the same commands for awards and Undo.
- Duplicate prevention works per participant per question (crossword entry or multiple-choice question).
- Levels and ranking are identical on every screen.

### FR-036 — Crossword Reveal Rollback

**Design:** ✅ Confirmed (D5, 2026-10-29) · **Implementation:** Engine command `HIDE_ANSWER` done and unit-tested (S1); cell recalculation in S2

**Acceptance Criteria**

- The operator can hide an entry that was revealed by mistake.
- Visible cells are recalculated from the remaining revealed entries; a letter shared with another revealed entry stays visible.
- Hiding an entry does not change EXP; EXP Undo stays a separate action.
- The rollback survives reloads and replay.

## 12. Stage 1 and Stage 2 Data Models (🟡 proposed for implementation)

```ts
type CrosswordDirection = 'across' | 'down';

interface CrosswordEntry {
  questionId: QuestionId;      // links the entry to the engine's question record
  number: number;              // number printed in the start cell
  direction: CrosswordDirection;
  row: number;                 // 0-based start cell
  col: number;
  answer: string;              // one syllable per cell, no spaces
  clue: string;
  difficulty: Difficulty;      // selects the EXP amount
}

interface CrosswordPuzzle {
  id: string;
  stageId: 1;
  rows: number;
  cols: number;
  entries: CrosswordEntry[];
}

interface ChoiceQuestion {
  id: QuestionId;
  stageId: 2;
  kind: 'choice';
  prompt: string;
  options: [string, string, string, string];
  correctOption: 1 | 2 | 3 | 4;
  difficulty: Difficulty;
  imageUrl?: string;           // pending decision D3
}

interface Participant {
  // existing fields …
  displayGroup: 'left' | 'right';
  displayOrder: number;        // position inside its group
}
```

- Crossword entries are converted into engine questions (`kind: 'crossword'`, prompt = clue), so awards, duplicate prevention, and Undo need no new scoring code.
- The public crossword view contains cell shapes and numbers for all entries but letters only for revealed entries.
- Game state gains `stageId`, `currentQuestionId` (null while the Stage 1 board waits for a selection), `revealedQuestionIds`, a display-only `timer`, and the IDs of processed commands. See `DEVELOPMENT_PLAN.md` Section 18.2.

## 13. Operator Observer Mode Requirements (added 2026-10-29)

**Design:** ✅ Confirmed (Option A). **Implementation:** not started unless stated.

### FR-037 — Operator Role and Authentication

- The operator signs in with an operator account (`OPERATOR` role) before any private control is shown.
- The operator never uses the QR participant flow and is never added to the roster.
- No character, EXP, level, ranking, or prize eligibility exists for the operator.
- No fake participant account represents the operator.
- 🟡 Mechanism: one operator account in the backend's authentication service; the role is checked on the server (owner approval of the backend is pending, `DEVELOPMENT_PLAN.md` Section 16.3).

### FR-038 — Operator Dashboard (`/operator`)

The operator can:

1. Monitor participant registrations and connection status.
2. Start and manage game stages.
3. Select questions or crossword entries.
4. View correct answers privately.
5. Reveal answers on the public display.
6. Select a participant to award EXP.
7. Undo an incorrect EXP award.
8. Rely on duplicate-award prevention (the button is disabled, and the server rejects duplicates).
9. Start, pause, and reset the timer.
10. Advance questions and transition between stages.
11. Monitor the current game state and synchronization status.

The Stage 1 and Stage 2 controls (`UI_UX.md` Section 13.3) live inside this dashboard.

### FR-039 — Public Display (`/display`)

- Shows the approved stage designs, participant characters, names, levels, and public EXP information.
- Shows questions and answer options; reveals answers only after operator confirmation.
- Shows EXP awards, level-ups, and stage transitions.
- Never shows operator controls. It is strictly read-only and sends no commands.
- Runs fullscreen on the external display in macOS extended-display mode.

### FR-040 — Server-Side Command Authorization

- Every game command is authorized on the server for the `OPERATOR` role.
- Participant and display connections cannot execute operator commands, including through direct backend requests.
- Participant joining uses a separate endpoint that can only board the matched participant.
- Every command carries a `commandId`; duplicates return the original result (engine support done in S1).

### FR-041 — Display Answer Confidentiality

- The display and participant clients never receive unrevealed answers, correct options, or crossword letters, whether in network messages, stored state, or JavaScript bundles.
- Question content is served only to the authenticated operator.

### FR-042 — Synchronization and Restoration

- `/operator` and `/display` stay synchronized in separate browsers and on separate devices.
- After a refresh or reconnection, each client restores the latest server state, including crossword reveals, the current question, the timer, and EXP.
- `/operator` shows the synchronization status and the last applied sequence number.

## 14. Stage 3 Requirements (updated 2026-10-29)

Design status: ✅ approved direction (puzzle content refined during implementation). Implementation status per item.

### FR-043 — Stage 3 Narrative Progression

**Implementation:** Engine core (S3-E1)

- The 12-step flow runs in order from configurable script data. The operator advances each step with an explicit target step, so a double click cannot skip a step.
- Leaving a chapter's investigation step requires all of its required puzzles to be solved.
- The train state follows the step: moving on travel steps, stopped at obstacles and investigations, arrived at the ending.
- The finale ends with the existing `FINISH_GAME` and final ranking.

### FR-044 — Stage 3 Content Validation

**Implementation:** Engine core (S3-E1)

- The validator rejects:
  - unknown references or duplicate IDs
  - evidence that a puzzle needs but that is only obtainable in a later chapter
  - ~~a Chapter 2 that uses no Chapter 1 evidence, or a Chapter 3 that lacks Chapter 1 or Chapter 2 evidence~~ → warning only since 2026-11-10 (the user-designed ROOM 1–3 do not reuse earlier-chapter evidence; ROOM 3 reuses the ROOM 2 password as a code)
  - a puzzle without an accepted answer or a solution path, and a major puzzle with fewer than three hints
  - a flow that breaks the travel → obstacle → investigation → (resolution) order or does not end with the ending step
- It warns when chapter clue counts or reasoning steps fall outside the design targets.
- Each evidence item declares its origin: `story` (fiction), `verified` (needs a source reference), or `placeholder`. Content with placeholders is not final.

### FR-045 — Investigation Objects

**Implementation:** Engine core (S3-E1); screens later

- Objects (clocks, notebooks, signs, schedules, photographs, maps, locks, …) are independent elements of the current chapter.
- The operator selects an object; its evidence becomes public and the object is marked investigated.
- Objects of later chapters are not public.

### FR-046 — Evidence Inventory

**Implementation:** Engine core (S3-E1)

- Each evidence item has a stable ID and a source chapter (and object, if any).
- Discovered evidence persists through all later chapters, reloads, and reconnections.
- The operator can also reveal evidence that has no object (for example, the reward of a solved puzzle).

### FR-047 — Puzzles and Attempts

**Implementation:** Engine core (S3-E1)

- Puzzle data separates ID, chapter, type, prompt, relevant evidence, answer rules, unlock conditions, hints, and solution path.
- Types: code, symbol sequence, ordering, matching, deduction. Answers are compared after normalization (case, spaces, and separators ignored).
- The operator submits answers privately. The correctness result is fixed in the event log.
- Wrong answers: brief failure response, immediate retry, no penalty, nothing lost.
- 🛠 Operator solution reveal for schedule control (marks the puzzle solved and shows its solution).

### FR-048 — Progressive Hints

**Implementation:** Engine core (S3-E1)

- At least three hints per major puzzle, revealed one level at a time by the operator.
- Hints never end or lock a puzzle.

### FR-049 — Stage 3 Screens

**Implementation:** Not started

- `/display`: train travel, obstacle, investigation scene with objects (investigated vs unexplored), evidence inventory, puzzle interface, attempt result, chapter transition, final arrival with all participant characters.
- `/operator`: Stage 3 controls (`UI_UX.md` Section 14).
- No answers, validation data, hints not yet revealed, or future chapter data reach `/display`.

### FR-050 — Inter-Stage Lobby

**Status:** ✅ Confirmed (2026-11-06)
**Implementation:** Implemented locally (engine, server, phone, projector, operator); not deployed

Stage completed → completion animation → automatic group transfer to the inter-stage lobby → individual movement → right-side next-stage entrance → individual waiting → operator-controlled briefing → operator-controlled gameplay start. Rules: `RULES.md` Section 9 (Stage transitions) and Section 4 (late arrival).

**Acceptance Criteria**

- Completing Stage 1 or Stage 2 records the completion once and puts everyone in the inter-stage lobby (`stagePhase: 'transit'`); no exit interaction is required.
- Each participant moves only their own character and enters the right-side entrance individually (`ENTER_STAGE`, own device only, once, proximity checked by the server). Entry never starts the next stage.
- Only the operator starts the next stage; participants still in the lobby are brought in and keep score eligibility.
- Questions, scoring, and timers are unavailable in the lobby; Undo and score corrections remain.
- The projector shows the shared lobby until the operator starts the briefing and never follows the first entrant; refresh shows the same state without replaying entry animations.
- Late participants join at the current shared phase; reconnecting participants keep identity, score, and location.
- No inter-stage lobby after the final stage.
- Operators have no stage-entry or entry-cancellation control.
