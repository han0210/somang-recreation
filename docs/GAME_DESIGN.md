# Game Design Document

## 1. Game Identity

**Title:** Somang Salvation Train  
**Korean Title:** 소망부 구원열차  
**Genre:** Live Quiz RPG / 2D Pixel Adventure  
**Players:** 10–20  
**Estimated Session:** 35–45 minutes  
**Platform:** Web  
**Interaction:** Operator-controlled, audience participation

**Status:** ✅ Core concept confirmed

## 2. Game Vision

Somang Salvation Train is a group experience in which members travel together through themed locations aboard a shared pixel-art train.

Each participant has a personalized character based on their appearance.

Answering questions earns EXP and increases character levels.

The game combines personal progression with a shared journey, encouraging fellowship, participation, and memorable interactions.

### Design Pillars

1. Fellowship before competition.
2. Easy participation without gaming skills.
3. Clear personal progression.
4. A memorable shared visual experience.
5. Simple and reliable operator controls.

## 3. Participant Model

### ✅ Confirmed

- Each participant has a unique internal ID.
- Each participant has a registered name.
- Each participant is associated with a pre-created pixel character.
- Participants join using QR codes.
- Participants manually enter their names.
- Successful matching allows them to confirm their characters.
- Characters board the train.
- Participants do not directly move or control characters.
- Participants receive EXP when selected by the operator.
- Individual levels and EXP persist during the session.

### 🟡 Proposed

- Assign carriage positions automatically based on available seats.
- Keep the same seat after reconnecting.
- Show a personal character card on each participant's phone.

## 4. Main Game Loop

### ✅ Confirmed

1. The train arrives and stops.
2. The current question appears.
3. Participants raise their hands.
4. The operator listens to verbal answers.
5. The operator enters the correct answer.
6. The operator reveals the answer.
7. The operator clicks the correct participant's name or character.
8. EXP is awarded.
9. The selected character receives a brief visual effect.
10. A special animation plays if the character levels up.
11. The operator clicks Next Question.
12. The train departs.
13. The next question begins after arrival.

The train must never advance automatically after an EXP award.

## 5. Train and Progression

### ✅ Confirmed

- The main transportation concept is a large pixel-art train.
- The train includes the Korean text "소망부".
- Participants are distributed across passenger carriages.
- The game uses horizontal scrolling.
- The train stops during quiz interactions.
- The operator controls departure and stage progression.

### 🟡 Proposed

- One locomotive and up to four passenger carriages.
- Approximately five participants per carriage.
- Two-dimensional parallax scenery.
- Short travel animations between questions.
- An optional cinematic view of the full train between stages.

The final carriage count and camera layout require a 20-participant readability test.

## 6. Stage Structure

### Stage 1 — Forest of Prayer

**Status:** ✅ Confirmed

**Theme:** Bright forest and railway environment

**Primary Activity:** Name and initial-letter quizzes

Participants identify names from prayer-request-related material approved for use in the event.

Potential presentation methods:

- Korean initial consonants
- Partial name reveals
- Progressive hints
- Text-based word puzzles

The operator controls answer entry, reveal, and EXP awards.

**Privacy requirement:** Only approved names or consented material may be used. Sensitive prayer details must not be displayed.

### Stage 2 — Library of Memories

**Status:** ✅ Confirmed

**Theme:** A magical library inspired by memories and shared experiences

**Primary Activity:** Quizzes about the Somang department, church, members, and shared events.

Supported question categories:

- Somang department events
- Church-related knowledge
- Members and their activities
- Shared memories
- Event photographs
- Historical moments from the department

Supported content:

- Text questions
- Images
- Clues
- Operator-entered answers

### 🟡 Proposed Presentation

A large magical book opens to reveal the current question or an associated image.

Questions should emphasize recognizable shared experiences rather than private information or facts known only to small friendship groups.

### Stage 3 — Final Destination

**Status:** ⏳ Undecided

The final theme and gameplay format are not confirmed.

Candidate concepts:

- Fantasy castle with a final boss
- Final challenge or race
- Treasure-based finale
- Another group-oriented challenge

Do not implement a boss fight as a confirmed requirement.

The final stage should offer a memorable conclusion and connect naturally to the award ceremony.

## 7. EXP and Level System

### ✅ Confirmed

- Correct answers award EXP.
- The operator awards EXP by clicking participants.
- EXP accumulates per participant.
- Character levels are based on accumulated EXP.
- Levels and EXP appear in participant data.
- EXP awards can be undone.
- Duplicate awards to the same participant for the same question are prevented.
- Multiple recipients per question are supported.
- The game may continue without an EXP recipient.

### ⏳ Undecided

- EXP values per difficulty
- Whether hints reduce EXP
- Level progression thresholds
- Whether bonus EXP exists
- Whether multiple correct participants receive equal EXP
- Maximum level, if any

### 🟡 Proposed

Use deterministic level progression for easy scoring and recovery.

Keep scoring independent from animation timing.

## 8. Ranking and Awards

### ✅ Confirmed

The event includes prizes associated with first, second, and third place.

Personal progression and rankings are part of the game.

### ⏳ Undecided

The exact award mechanism is not finalized.

Candidate policies:

- Direct prizes for the top three rankings
- Level-weighted prize drawing
- Top-three awards plus a participation drawing

Tie-handling and participant-name display policies must be reviewed against existing project documentation before final implementation.

## 9. Participation Fairness

### 🟡 Proposed

- Mix easy and difficult questions.
- Avoid repeated dominance by a small group.
- Include questions accessible to newcomers.
- Vary question categories.
- Consider first-correct-answer bonuses only if they do not distort competition.
- Avoid public embarrassment after incorrect answers.
- Avoid personal or sensitive questions without explicit consent.

## 10. End Conditions

### ✅ Confirmed

The operator controls game progression.

### ⏳ Undecided

- Final stage completion condition
- Time-limit behavior
- Final ranking publication timing
- Prize-drawing sequence

## 11. Acceptance Criteria

- All joined participants retain distinct characters and progression.
- No participant needs direct gamepad or keyboard controls.
- Only operator actions advance the game.
- EXP changes are consistent across screens.
- Participants can identify their characters.
- Stage 1 and Stage 2 support the agreed content types.
- Stage 3 is not presented as finalized without approval.
- Ranking is reproducible from stored EXP records.