# Functional Requirements

## 1. Purpose

This document defines the required application behavior for Somang Salvation Train.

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
- The projector transitions from lobby to gameplay.
- The game can start before every registered member has joined.

### FR-007 — Question Display

**Status:** ✅ Confirmed

The current question appears on the projector when the train arrives.

**Acceptance Criteria**

- The correct question is displayed.
- The train remains stopped.
- The answer is not unintentionally exposed.
- Images are displayed when the question includes media.

### FR-008 — Operator Answer Entry

**Status:** ✅ Confirmed

The operator enters the answer after participants respond verbally.

**Acceptance Criteria**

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

**Status:** ✅ Required; ⏳ formula undecided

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

### FR-016 — Operator-Controlled Departure

**Status:** ✅ Confirmed

The train departs only after the operator selects Next Question.

**Acceptance Criteria**

- EXP awards do not trigger departure.
- Repeated advance commands do not skip questions.
- The train shows a travel animation.
- The next question starts after arrival.

### FR-017 — Stage Transitions

**Status:** ✅ Confirmed

The game supports multiple stages with distinct visual environments.

**Acceptance Criteria**

- Stage 1 uses the Forest of Prayer theme.
- Stage 2 uses the Library of Memories theme.
- Stage 3 remains configurable until approved.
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

**Status:** ✅ Ranking required; ⏳ final tie policy unresolved

**Acceptance Criteria**

- Rankings use authoritative participant progression.
- Tie handling is deterministic once approved.
- Undo actions update rankings consistently.

### FR-022 — Award Ceremony

**Status:** ⏳ Undecided

The system will support an award presentation after the final stage.

The exact drawing or prize allocation policy requires approval.

## 8. Reliability and Operations

### FR-023 — Reconnection

**Status:** ✅ Required

A participant reconnecting must retain their character and progression.

### FR-024 — Persistent State

**Status:** ✅ Required

The official game state survives client reloads.

### FR-025 — Operator Recovery

**Status:** 🟡 Proposed

Provide a clear recovery path for interrupted sessions and accidental actions.

### FR-026 — Read-Only Projector

**Status:** ✅ Confirmed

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

## 10. Implementation Verification

🛠 All functional requirements must be checked against the actual repository.

A confirmed requirement is not automatically a completed feature.