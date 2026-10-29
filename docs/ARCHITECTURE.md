# System Architecture

## 1. Architectural Goal

Support a reliable real-time quiz game with one authoritative game session shared across three interfaces:

1. Operator dashboard
2. Projector game screen
3. Participant mobile interface

The implementation must keep gameplay decisions separate from animation rendering.

## 2. Logical Architecture

**Status:** 🟡 Proposed architecture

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
- Authentication implementation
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

Inspect the actual repository before using it as a migration plan.