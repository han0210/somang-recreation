# Game Rules

## 1. Purpose

This document defines the official gameplay rules for Patience of hope.

It serves as the primary source of truth for scoring, leveling, quiz progression, participant eligibility, and game completion.

Rules marked as undecided must not be implemented as finalized behavior.

## 2. Rule Status

- ✅ Confirmed: Approved gameplay rule
- 🟡 Proposed: Recommended but not approved
- ⏳ Undecided: Requires a decision
- 🛠 Implementation: Must be verified against the codebase
- 🛠 Preserved (pending verification): Existing implemented behavior that the project owner asked to keep for now. It is not a newly approved rule and must be re-reviewed before it is treated as final.

> **Restoration note (2026-10-29):** This file was found truncated in the middle of Section 6. Sections 1–5 and the confirmed part of Section 6 are the original text. Everything after "Section 6 — Undecided" was reconstructed from `GAME_DESIGN.md`, `FUNCTIONS.md`, the verified codebase (`src/game/*`), and the project owner's Phase 0 decisions. The original wording of the missing part was not available.

## 3. Game Authority

### ✅ Confirmed

- Only the operator can start the game.
- Only the operator can advance questions.
- Only the operator can reveal answers.
- Only the operator can award or reverse EXP.
- Participants cannot modify gameplay state.
- Participants answer questions verbally after raising their hands.

### ✅ Operator observer mode (2026-10-29)

- The operator is an authenticated `OPERATOR` role, separate from participant registration.
- The operator never registers through the QR flow, is never in the participant roster, and has no character, EXP, level, or ranking.
- The operator cannot answer as a contestant and is excluded from prize drawings and winner selection.
- The operator manages gameplay in every stage from the private `/operator` dashboard.
- The public `/display` is read-only and shows answers only after the operator reveals them.

## 4. Participant Registration

### ✅ Confirmed

1. Participants scan the event QR code.
2. Participants manually enter their names.
3. The system matches each name to a pre-registered character.
4. Participants confirm their matched characters.
5. Characters board the Somang train.
6. The operator starts the game.

### ✅ Required (see FUNCTIONS.md FR-023, FR-024)

- A reconnecting participant must keep the same identity, character, EXP, and level.
- Reconnecting must not create a second participant record.

### 🟡 Proposed

- Duplicate or ambiguous identities should require explicit resolution.
- Late joining should be controlled by an explicit policy.
- A participant keeps the same seat after reconnecting.

### ✅ Late arrival and reconnection (2026-11-06, with the inter-stage lobby)

- A participant may join at any time before the game ends. The location follows the current shared phase; nobody is sent into an already completed stage:
  - before the game starts: the initial lobby and its central 입장하기 portal;
  - during an inter-stage lobby: that lobby, entering through the right-side next-stage entrance (this also makes them a participant);
  - while a stage (briefing or play) is in progress: they join that stage directly.
- A late participant starts with the points they already have (normally 0) and is score-eligible from the moment they join. No catch-up points.
- Reconnecting restores the same participant, character, score, and location. A participant who already entered the next stage is not returned to the lobby.
- A late or reconnecting participant can never change the shared phase.

### ⏳ Undecided

- Late-join eligibility details beyond the 2026-11-06 policy above (for example, a cut-off time)
- Exact duplicate-name resolution policy
- Exact reconnect identity policy (name entry alone does not prove ownership)

## 5. Quiz Progression

### ✅ Confirmed

The standard question sequence is:

1. The train arrives and stops.
2. The question is displayed.
3. Participants raise their hands and respond verbally.
4. The operator enters the correct answer.
5. The operator reveals the answer.
6. The operator selects the correct participant or participants.
7. The system awards EXP.
8. The relevant character receives an EXP effect.
9. A level-up animation plays if applicable.
10. The operator clicks Next Question.
11. The train departs.
12. The next question begins after arrival.

The game must not advance automatically after an EXP award.

🛠 Implementation gap: the current code has no answer-entry field. Answers are pre-registered in `src/data/questions.ts` and only revealed by the operator. The confirmed rule is that the operator enters the answer after the question is displayed. Pre-filling an editable answer from prepared question data is a 🟡 proposal, not an approved rule.

**Stages 1 and 2 (✅ latest decision, 2026-10-29):** answers come from prepared content. In Stage 1 the operator confirms the prepared answer of the selected crossword entry. In Stage 2 the operator reveals the prepared correct option. Typed operator answer entry (FR-008) remains for live-entered questions (FR-020). Under decision D1 (2026-10-29), steps 1, 11, and 12 do not involve train movement in Stages 1 and 2: questions change in place. Moving between stages follows the inter-stage lobby rules (Section 9, 2026-11-06), not a train departure.

## 6. EXP Award Rules

### ✅ Confirmed

- EXP is awarded through an operator action.
- Clicking an eligible participant awards the configured EXP.
- The same participant cannot receive the same question award twice by default.
- Multiple participants may receive EXP for one question.
- A question may end without an EXP recipient.
- Incorrect awards can be reversed.
- EXP is accumulated for each participant.

### ⏳ Undecided

- EXP amounts by difficulty (final balance)
- Whether revealed hints reduce EXP
- Whether bonus EXP exists
- Whether all correct participants of one question receive equal EXP

### 🟡 Proposed

- EXP by difficulty: easy 50, normal 75, hard 100.
- The EXP amount is fixed at award time, so a later configuration change does not alter past awards.
- An Undo reverses a specific earlier award and keeps it in the history as reversed.

🛠 The proposed values are currently hard-coded as defaults in `src/game/config.ts` (`DEFAULT_CONFIG`). They are not final.

## 7. Levels

### ✅ Confirmed

- Levels are derived from accumulated EXP.
- One formula is used on every screen.
- Undo recalculates the level.

### 🟡 Proposed

- Level 1 at 0 EXP, plus one level for every 100 EXP (`level = 1 + floor(exp / 100)`).

### ⏳ Undecided

- Final level progression formula
- Maximum level, if any

🛠 The proposed formula is implemented in `src/game/level.ts` (`levelFromExp`) as a placeholder.

## 8. Ranking and Ties

### ✅ Confirmed

- Rankings are part of the game.
- Rankings are derived from the authoritative EXP record and reflect Undo.

### 🛠 Preserved (pending verification) — Shared ranking for tied scores

Existing behavior in `src/game/ranking.ts` (`rankParticipants`):

- Participants are ordered by accumulated EXP, highest first.
- Participants with the same EXP share the same rank.
- The next rank skips the shared positions (standard competition ranking: 1, 1, 3).
- Among tied participants, display order follows seat number only; it does not change the rank.
- Only boarded participants, or participants who already have EXP, are ranked.

This behavior was requested by the project owner during earlier planning and is kept until it is re-reviewed together with the award policy (Section 11).

### ✅ Individual competition (2026-10-29)

- Ranking is individual only.
- Display groups (left "형제", right "자매") never affect EXP, levels, or ranking.
- There are no team scores, team rankings, team rewards, or team victory conditions.

## 9. Stage Rules

### Stage 1 — Forest of Prayer

#### ✅ Confirmed (2026-10-29)

- Stage 1 is a numbered crossword puzzle built from manually prepared puzzle data (positions, directions, answers, clues). Automatic generation is not allowed.
- A participant verbally chooses a number and direction. The operator selects that entry, and its clue is displayed.
- The participant answers verbally. The operator confirms the correct answer.
- Confirming reveals the entry's cells, which stay visible for the rest of the stage, including after reloads.
- The operator clicks the correct participant to award EXP. Each crossword entry is one question for duplicate prevention and Undo.
- Only approved content may be used. Sensitive prayer details must not be displayed.

#### ✅ Confirmed (D2, D5 — 2026-10-29)

- The puzzle is manually authored: about 10×10 cells and 12–15 entries to start, sized to fit valid intersections (D2 is provisional until the content is final). One Korean syllable per cell. Automatic generation is not allowed.
- Puzzle data is validated before use: out-of-bounds entries, conflicting intersections, duplicate question IDs, and malformed answers are rejected. A preview of the board is reviewed before the content is finalized.
- The operator can hide an incorrectly revealed entry. Visible cells are recalculated from the remaining revealed entries, so letters shared with another revealed entry stay visible. Hiding an entry never changes EXP; EXP Undo is a separate action.

#### 🛠 Implementation choices (2026-10-29)

- An already revealed entry may be selected again, so the operator can still award EXP for it after returning to the board.
- Selecting an entry has no scoring effect.

#### 🛠 Preserved code, not used by Stage 1 — Name masking

Since 2026-10-29 Stage 1 is a crossword. The behavior below remains in `src/game/mask.ts` and is supported by the engine for `name` questions, but no Stage 1 content uses it. Removing it requires approval.

Existing behavior in `src/game/mask.ts`:

- Names of 3 characters: 2 characters are hidden. Names of 1–2 characters: 1 is hidden. Names of 4 or more characters: half (rounded down) are hidden. Whitespace is never hidden.
- The hidden positions are random but fixed per question (seeded by question ID and name), so they do not change after a reload or on another screen.
- Hidden characters are shown as `○` before any hint.
- Hint 1 shows the initial consonants of the hidden characters. Each further hint reveals one hidden character.
- The maximum number of hints equals the number of hidden characters, so hints alone never reveal the whole name.
- After the operator reveals the answer, the full name is shown.

### Stage 2 — Library of Memories

#### ✅ Confirmed (2026-10-29)

- Four-option multiple-choice questions about Somang, church activities, members, and shared memories.
- Participants raise their hands and answer verbally.
- The operator reveals the correct option. The correct option is never visible on the projector before the reveal.
- The operator awards EXP by clicking each correct participant.
- Questions use shared, recognizable experiences rather than private information.
- ✅ D3: text-only and image-based questions are both supported. Image questions show the image in the central question area and four readable options below.

### Shared rules for Stages 1 and 2

#### ✅ Confirmed (2026-10-29)

- The operator alone starts the game, selects or advances questions, confirms and reveals answers, and awards EXP.
- One scoring path: the existing EXP, level, ranking, duplicate-prevention, and Undo logic. No stage has its own scoring engine.
- The timer is informational only: no automatic penalties, no time-based EXP bonuses, no automatic question advancement.
- ✅ D4: the default duration is 30 seconds. The timer starts only when the operator starts it. The operator can start, pause or stop, and reset it. At zero the projector shows "Time Up" (시간 종료) and nothing else happens.
- 🛠 Implementation choice: changing the question returns the timer to the stopped default state; it never starts by itself.
- Game state persists across reloads.

### Stage transitions — Inter-stage lobby (✅ approved 2026-11-06)

This section replaces every earlier rule about automatic train departure, operator-commanded departure, or direct automatic entry into the next stage. The initial lobby and boarding flow before Stage 1 are unchanged.

Authoritative flow: stage completed → completion animation (about 6.5 seconds) → automatic group transfer to the inter-stage lobby → individual character movement → right-side next-stage entrance → individual waiting → operator-controlled briefing → operator-controlled gameplay start.

- Completion uses the existing criteria (Stage 1: every crossword entry resolved; Stage 2: the last question revealed and then 「다음」). It is recorded exactly once; repeated commands never repeat the transition.
- Completion automatically places everyone in a shared inter-stage lobby (Stage 1 → 2 and Stage 2 → 3). There is no exit portal in the completed stage and no exit interaction in the lobby.
- The entrance is on the right and shows the next stage's approved name (Stage 3: 사라진 종착역). The current background (a temporary reuse of the station lobby artwork) is provisional and may be replaced without changing these rules.
- Each participant moves only their own character (left/right) and enters the right-side entrance individually. Entry is server-recorded once (`ENTER_STAGE`) and changes only that participant's location. The first entrant never starts the next stage; a participant who has not entered never blocks others.
- Entered participants wait. Only the operator starts the next stage: 「STAGE n 브리핑 시작」 (`START_STAGE`) shows the existing briefing, then 「게임 시작」 (`BEGIN_STAGE`) starts play. There is no all-ready rule.
- Participants still in the lobby when the operator starts are brought into the next stage automatically and keep their score eligibility.
- Identity, character, score, ranking, and session data are never changed by the lobby.
- The operator has no stage-entry or entry-cancellation control (not approved, 2026-11-06). Questions, scoring, and timers are unavailable in the lobby; existing Undo and score correction remain available.
- After the final stage there is no inter-stage lobby; the existing final completion, ranking, and prize flow applies.

### Stage 3 — The Missing Final Station

#### ✅ Confirmed (2026-10-29)

Progression:

- The 12-step flow (`GAME_DESIGN.md` Section 6) is followed in order. The operator advances every step.
- The train moves on travel steps and stops at each obstacle. An obstacle is removed only when its chapter's required puzzles are solved.
- The ending is reached only after Chapter 3 is solved.

Investigation:

- Participants verbally request an object to investigate. The operator selects it, and the display reveals its clue.
- Discovered evidence goes into a persistent evidence inventory that stays available for the rest of the stage, including after reloads.
- The operator controls when hidden evidence becomes public. Future clues are never shown before their unlock condition.
- Investigated and unexplored objects are visually distinguishable where feasible.

Puzzles:

- The operator submits the group's proposed answer privately, and the game validates it.
- A wrong answer shows a brief failure response. Evidence and completed chapters are kept, the group can retry immediately, and nothing is penalized or permanently failed.
- Each major puzzle has at least three operator-controlled hints: (1) point to a relevant clue, (2) explain a relationship between clues, (3) give a strong direction without necessarily stating the answer.
- Chapters do not fail automatically when time runs out. For schedule control, the operator may resolve a puzzle by revealing its solution (🛠 implementation choice, Section 9 "controlled progression").

Cooperation and scoring:

- Stage 3 is cooperative. `GRANT_EXP` is rejected in Stage 3. There is no Stage 3 ranking, elimination, or boss HP mechanic. Stage 1 and 2 results are never modified by Stage 3.
- Operator corrections of earlier stages (Undo, manual adjustment) stay available, because they are not Stage 3 rewards.

Content:

- Church and participant facts must come from verified material. Invented facts are never presented as real; placeholders are labeled.

🛠 The boss HP prototype (`src/game/publicView.ts`, `src/projector/ProjectorScreen.tsx`) is kept until its removal is approved and is not used for Stage 3.

## 10. Train Movement

### ✅ Confirmed

- The train travels from left to right. The locomotive faces right.
- The train displays the Korean text "소망부".
- The train stays stopped while a question is active.
- The train never conveys participants into the next stage. Stage-to-stage movement uses the inter-stage lobby (Section 9, 2026-11-06); the train remains part of the world and of the completion and lobby artwork.
- ✅ Stage 3 exception (2026-10-29): in Stage 3 the train moves between obstacles as part of the gameplay; D1 below still applies to Stages 1 and 2.
- ✅ D1 (2026-10-29): the train appears in the lobby and boarding sequence, between stages, and in the finale; no train movement occurs between individual questions; small decorative train elements in the approved stage screens may remain.
- EXP awards never trigger departure.
- Repeated advance commands must not skip questions.

### 🟡 Proposed

- Train transitions of about 2–3 seconds.

## 11. Awards and End of Game

### ✅ Confirmed

- The event includes prizes for first, second, and third place.
- The operator controls the end of the game.
- ✅ (2026-10-29) Only participants are eligible for rankings, winners, and prize drawings; the operator is excluded.

### ⏳ Undecided

- Final award and drawing rules
- How shared ranks affect prize allocation
- Final ranking publication timing
- Final stage completion condition and time-limit behavior

## 12. Not Allowed Without Approval

- Implementing undecided rules as final behavior
- Automatic progression after an EXP award
- Participant-side scoring or progression actions
- Unapproved Stage 3 boss mechanics
- Individual EXP awards, elimination, or permanent failure in Stage 3
- Invented church or member facts presented as real
- Unapproved EXP bonuses or penalties
- Team scores, team rankings, team rewards, or team victory conditions
- Automatic crossword puzzle generation
- Timer-based penalties, time bonuses, or automatic advancement
- Operator controls on the projector screen
- Using design reference images as flattened gameplay backgrounds
- Representing the operator as a participant, or giving the operator EXP, rank, or prizes
- Operator commands from participant or display connections
