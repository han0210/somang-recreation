# Game Rules

## 1. Purpose

This document defines the official gameplay rules for Somang Salvation Train.

It serves as the primary source of truth for scoring, leveling, quiz progression, participant eligibility, and game completion.

Rules marked as undecided must not be implemented as finalized behavior.

## 2. Rule Status

- ✅ Confirmed: Approved gameplay rule
- 🟡 Proposed: Recommended but not approved
- ⏳ Undecided: Requires a decision
- 🛠 Implementation: Must be verified against the codebase

## 3. Game Authority

### ✅ Confirmed

- Only the operator can start the game.
- Only the operator can advance questions.
- Only the operator can reveal answers.
- Only the operator can award or reverse EXP.
- Participants cannot modify gameplay state.
- Participants answer questions verbally after raising their hands.

## 4. Participant Registration

### ✅ Confirmed

1. Participants scan the event QR code.
2. Participants manually enter their names.
3. The system matches each name to a pre-registered character.
4. Participants confirm their matched characters.
5. Characters board the Somang train.
6. The operator starts the game.

### 🟡 Proposed

- Existing participants should recover their session after reconnecting.
- Duplicate or ambiguous identities should require resolution.
- Late joining should be controlled by an explicit policy.

### ⏳ Undecided

- Late-join eligibility
- Exact duplicate-name resolution policy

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

- EXP amounts by difficulty
- Hint