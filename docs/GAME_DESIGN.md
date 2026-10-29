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
- ✅ (2026-10-29) Each participant belongs to one display group: left ("형제" / Brothers) or right ("자매" / Sisters). Internally this is the neutral field `displayGroup: 'left' | 'right'`.
- ✅ (2026-10-29) The operator is an authenticated game controller, not a participant: no QR registration, no roster entry, no character, EXP, level, ranking, contestant answers, or prize eligibility. See `ARCHITECTURE.md` Section 14.
- ✅ (2026-10-29) Display groups only decide where a participant appears on screen. The game is an individual competition: there are no team scores, team rankings, team rewards, or team victory conditions.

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

✅ **Resolved by decision D1 (2026-10-29):** The train appears in the lobby and boarding sequence, between stages, and in the finale; no train movement occurs between individual questions; small decorative train elements in the approved stage screens may remain. In Stages 1 and 2 the steps above apply without train arrival or departure (steps 1, 12, 13); questions change in place, and the stage-specific flows in Section 6 apply. The operator-triggered departure now happens between stages. Answers in Stages 1 and 2 come from prepared content that the operator confirms or reveals (step 5).

## 5. Train and Progression

### ✅ Confirmed

- The main transportation concept is a large pixel-art train.
- The train travels from left to right, and the locomotive faces right.
- The train includes the Korean text "소망부".
- Participants are distributed across passenger carriages.
- The game uses horizontal scrolling.
- The train stops during quiz interactions.
- The operator controls departure and stage progression.
- ✅ D1 (2026-10-29): the train appears in the lobby and boarding sequence, between stages, and in the finale; no train movement occurs between individual questions; small decorative train elements in the approved stage screens may remain.

### 🟡 Proposed

- One locomotive and up to four passenger carriages.
- Approximately five participants per carriage; fewer participants use fewer carriages.
- Two-dimensional parallax scenery.
- Short travel animations of about 2–3 seconds between questions.
- A full-train camera during quizzes, with a brief close-up of the EXP recipient.
- An optional cinematic view of the full train between stages.

See `TRAIN_REVIEW.md` for the layout and camera comparison.

The final carriage count and camera layout require a 20-participant readability test.

## 6. Stage Structure

### Stage 1 — Forest of Prayer

**Status:** ✅ Confirmed (gameplay updated 2026-10-29)

**Theme:** Bright forest, sky, and castle walls around a railway

**Visual reference:** `design-references/stage1/stage1-approved.png` — ✅ approved design · 🛠 not implemented

**Primary Activity:** Numbered crossword puzzle

Confirmed flow:

1. The crossword board is displayed with numbered entries.
2. A participant verbally chooses a number and direction (for example, "가로 3번").
3. The operator selects that entry on the operator screen.
4. The entry's clue is displayed on the projector.
5. The participant answers verbally.
6. The operator confirms the correct answer.
7. The entry's cells are revealed and stay visible for the rest of the stage.
8. The operator clicks the participant who answered correctly to award EXP.

If an entry was revealed by mistake, the operator can hide it again (D5). Cells shared with other revealed entries stay visible. EXP Undo remains a separate action.

Rules:

- The board is built from manually prepared puzzle data: word positions, directions, answers, and clues. Automatic puzzle generation is not allowed.
- The approved mockup is a visual reference only. Its grid, numbers, and clue text are not puzzle content.
- EXP, levels, ranking, duplicate prevention, and Undo use the shared engine. Stage 1 has no separate scoring.
- Operator controls never appear on the projector.

**Superseded (2026-10-29):** Name and initial-consonant quizzes are no longer the Stage 1 activity. 🛠 The name-masking code stays in the repository (`RULES.md` Section 9) but is not used by Stage 1. Removing it requires approval.

**Privacy requirement:** Clues and answers use approved content only. Sensitive prayer details must not be displayed.

### Stage 2 — Library of Memories

**Status:** ✅ Confirmed (gameplay updated 2026-10-29)

**Theme:** A library-themed quiz show

**Visual reference:** `design-references/stage2/stage2-approved.png` — ✅ approved design · 🛠 not implemented

**Primary Activity:** Four-option multiple-choice quiz show with a speed-quiz atmosphere

Question topics:

- Somang department events and history
- Church activities
- Members and their activities
- Shared memories

Confirmed flow:

1. The question and four numbered options appear in the central panel.
2. Participants raise their hands and answer verbally.
3. The operator reveals the correct option.
4. The operator clicks each correct participant to award EXP.
5. The operator moves to the next question.

Rules:

- The timer is informational only. It causes no penalties, no time-based EXP bonuses, and no automatic advancement.
- Questions use shared, recognizable experiences rather than private information or facts known only to small friendship groups.
- ✅ D3 (2026-10-29): Stage 2 supports text-only and image-based four-choice questions. An image question uses the central question area for the image and keeps four readable options below it.

**Superseded (2026-10-29):** The earlier 🟡 "large magical book" presentation proposal is replaced by the approved quiz-show composition.

### Shared Screen Layout for Stages 1 and 2

**Status:** ✅ Confirmed (2026-10-29)

- Brothers are shown on the left and Sisters on the right.
- The approved layout shows up to ten participants per side.
- Each participant has an individual character, name, level, and progression (EXP) display.
- Uneven group sizes are allowed. Groups are never mixed automatically to balance the sides.
- ✅ D6 (2026-10-29): The approved layout holds up to ten participants per group. An overflow layout is prepared only if the actual roster needs more than ten slots on either side (`UI_UX.md` Section 13.4).
- The approved screens are implemented as independent components, not as a flattened background image (`ART_DIRECTION.md` Section 13).

### Stage 3 — Escape-Room Finale

**Status:** ✅ Format and difficulty curve confirmed (2026-10-29) · ⏳ setting, story, puzzles, and completion details undecided · 🛠 not implemented

**Concept reference:** `design-references/stage3/stage3-approved.png`. It is a concept reference, not an implementation specification. ⚠ The file is not in the repository yet (checked 2026-10-29).

**Format:** Three interconnected escape-room scenes forming one continuous mystery, solved cooperatively by all participants.

#### Progressive difficulty curve (✅ confirmed)

| Scene | Difficulty | Reasoning | Clue continuity |
|---|---|---|---|
| 1 — Introductory Investigation | Easy → Medium | About 1–2 reasoning steps; introduces investigation and clue interaction | Establishes clues that become relevant again later |
| 2 — Intermediate Investigation | Medium → Hard | Combining several pieces of evidence; cross-checking, ordering, multi-step reasoning | Reuses at least one clue from Scene 1 |
| 3 — Final Mystery | Hard → Very Hard | Multi-stage deduction and evidence synthesis | Clues from both Scene 1 and Scene 2 are essential; hardest puzzle and strongest narrative payoff |

#### Global design rules (✅ confirmed)

- Difficulty increases through reasoning complexity, not arbitrary time pressure.
- Every puzzle has a logically verifiable solution.
- No ambiguous answers and no unreasonable hidden assumptions.
- Progressive hints, revealed only by the operator.
- No elimination and no permanent failure states.
- Collected evidence is preserved across scenes.
- One continuous mystery across all three scenes.
- Church- and member-related clues are mixed with traditional escape-room puzzles.
- Stage 3 is cooperative and separate from the individual EXP competition.

#### Content sourcing

- Church and member facts used in clues must come from verified source material supplied or approved by the project owner.
- Do not invent or finalize such facts. Until verified material exists, use clearly labeled placeholders.
- Private or sensitive personal information is never used (same rule as Stages 1 and 2).

#### ⏳ Undecided

- Setting, narrative, and the mystery's resolution
- The actual puzzles, clues, answers, and hint texts
- How the group submits answers (🟡 proposal: verbally, confirmed by the operator)
- The number of puzzles per scene and the time budget
- How the finale connects to the award ceremony
- Release priority for the Nov 12 deadline (`DEVELOPMENT_PLAN.md` Section 20)

**Superseded (2026-10-29):** The earlier candidate concepts (fantasy castle with a boss, race, treasure finale) are replaced by the escape-room format. 🛠 The boss HP prototype (`src/game/publicView.ts`, `src/projector/ProjectorScreen.tsx`) ties boss damage to EXP awards, which conflicts with the rule that Stage 3 is separate from EXP. It must not be used for Stage 3. The code is kept until its removal is approved.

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

- Final EXP balance per difficulty
- Whether hints reduce EXP
- Final level progression thresholds
- Whether bonus EXP exists
- Whether multiple correct participants receive equal EXP
- Maximum level, if any

### 🟡 Proposed

- EXP values: easy 50, normal 75, hard 100.
- Level formula: `level = 1 + floor(exp / 100)`.
- Use deterministic level progression for easy scoring and recovery.
- Keep scoring independent from animation timing.

Detailed rules: `RULES.md` Sections 6–7.

## 8. Ranking and Awards

✅ (2026-10-29) Rankings, winners, and prize drawings include participants only. The operator is never eligible.

### ✅ Confirmed

The event includes prizes associated with first, second, and third place.

Personal progression and rankings are part of the game.

### ⏳ Undecided

The exact award mechanism is not finalized.

Candidate policies:

- Direct prizes for the top three rankings
- Level-weighted prize drawing
- Top-three awards plus a participation drawing

### 🛠 Preserved (pending verification)

Tied scores share the same rank (1, 1, 3). See `RULES.md` Section 8. How shared ranks affect prize allocation is undecided.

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