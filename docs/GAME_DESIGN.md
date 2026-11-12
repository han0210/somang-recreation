# Game Design Document

## 1. Game Identity

**Title:** Patience of hope  
**Korean Subtitle:** 소망으로 이어지는 우리의 여정  
**Previous working title:** 소망부 구원열차 (Somang Salvation Train). No longer used.  
**Official Train Name:** 소망호 (SOMANG EXPRESS) — final, 2026-11-11. Korean text uses 소망호; English text and train lettering use SOMANG EXPRESS. "구원열차" is retired.  
**Genre:** Live Quiz RPG / 2D Pixel Adventure  
**Players:** 10–20  
**Estimated Session:** 35–45 minutes  
**Platform:** Web  
**Interaction:** Operator-controlled, audience participation

**Status:** ✅ Core concept confirmed

## 2. Game Vision

Patience of hope is a group experience in which members travel together through themed locations aboard a shared pixel-art train.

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

✅ **Resolved by decision D1 (2026-10-29):** The train appears in the lobby and boarding sequence, between stages, and in the finale; no train movement occurs between individual questions; small decorative train elements in the approved stage screens may remain. In Stages 1 and 2 the steps above apply without train arrival or departure (steps 1, 12, 13); questions change in place, and the stage-specific flows in Section 6 apply. Moving between stages follows the inter-stage lobby (Section 5A, 2026-11-06); there is no train departure into the next stage. Answers in Stages 1 and 2 come from prepared content that the operator confirms or reveals (step 5).

## 5. Train and Progression

### ✅ Confirmed

- The main transportation concept is a large pixel-art train.
- The train travels from left to right, and the locomotive faces right.
- The train includes the Korean text "소망부".
- Participants are distributed across passenger carriages.
- The game uses horizontal scrolling.
- The train stops during quiz interactions.
- The operator controls stage progression: the next stage starts only from the operator's briefing start and 게임 시작 (Section 5A). Participants move between stages themselves through the inter-stage lobby; the train does not carry them into the next stage.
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

## 5A. Stage Transitions — Inter-Stage Lobby (✅ approved 2026-11-06)

Supersedes earlier transition wording (automatic train departure after completion, operator-commanded departure, direct automatic entry into the next stage). The initial lobby, QR entry, and central 입장하기 portal before Stage 1 are unchanged.

Flow: stage completed → completion animation (about 6.5 s, existing) → automatic group transfer to the inter-stage lobby → each participant walks their own character right → right-side next-stage entrance → individual waiting → operator starts the briefing → operator clicks 게임 시작.

- Inter-stage lobbies exist between Stage 1 → 2 and Stage 2 → 3 only. After Stage 3 the approved finale (rankings, prize drawing) follows.
- The entrance is on the right and shows the next stage's approved name (기억의 도서관, 사라진 종착역). The background is provisional: the station lobby artwork is temporarily reused; the final background (approved stage artwork or Codex assets) is pending and replaceable without changing gameplay.
- Stage 3 content gap (pending work): the approved Stage 3 is 「STAGE 3 — 사라진 종착역」 (cooperative escape room). The current official content still holds the demo Stage 3 quiz (「최후의 성 · 퀴즈 보스전」), which is not the approved design and is left untouched for now. Only the entrance label uses the approved name.
- Movement uses each participant's phone, left/right only, within the world bounds; other participants are visible. No minigame, timer, scoring, or obstacle in the lobby.
- Entering is individual and changes only that participant's location. It never starts the next stage. Only the operator starts it, without waiting for everyone; participants still in the lobby join the stage automatically and keep score eligibility.
- The projector shows the shared lobby until the operator starts the next stage's briefing; it never follows the first entrant.
- The train remains part of the world (initial boarding, lobby and completion artwork) but is no longer the mechanism that advances stages.

Detailed rules: `RULES.md` Section 9 (Stage transitions), late arrival and reconnection in `RULES.md` Section 4.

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

### Stage 3 — The Missing Final Station (사라진 종착역)

**Status:** ✅ Concept, gameplay direction, 12-step flow, difficulty curve, and cooperative policy approved (2026-10-29) · 🟡 individual puzzles, answers, narrative details, and scene-specific UI are refined during implementation · 🛠 engine core in progress

**References:** `design-references/stage3/stage3-approved.png` (concept) and `design-references/stage3/stage3-flow-approved.png` (12-step flow). Both were inspected on 2026-10-29. They are visual references only: their sample codes, dates, photographs, and texts are not puzzle content.

**Format:** A cooperative, story-driven escape-room mystery. All participants investigate, collect evidence, discuss, and solve interconnected puzzles so 소망호 (SOMANG EXPRESS) can reach its missing final destination. It is one continuous mystery, not three mini-games, and not a multiple-choice quiz or boss battle.

#### Core loop (✅)

Train movement → obstacle encounter → investigation → evidence collection → group discussion → puzzle resolution → obstacle removal → train movement.

#### 12-step flow (✅; configurable, order preserved)

| Step | State | Description |
|---|---|---|
| 01 | Travel — prologue | The train departs toward its final destination |
| 02 | Obstacle 1 | Abandoned station with a malfunctioning signal |
| 03 | Chapter 1 investigation — Missing Stationmaster's Records | Investigate the station |
| 04 | Chapter 1 resolution | Signal-control puzzle solved |
| 05 | Travel | Signal restored; the train departs |
| 06 | Obstacle 2 | A sealed tunnel blocks the route |
| 07 | Chapter 2 investigation — Sealed Tunnel of Memories | Church and community memories |
| 08 | Chapter 2 resolution | Multi-step puzzle with interconnected evidence |
| 09 | Travel | The tunnel opens |
| 10 | Obstacle 3 | Final station sealed; signals and identity hidden |
| 11 | Chapter 3 investigation — The Secret of the Final Station | Combine all earlier evidence; hardest puzzle |
| 12 | Final arrival and ending | Mystery resolved; all participant characters appear |

**Train exception (✅):** The rule of no train movement within a stage (D1) still applies to Stages 1 and 2. In Stage 3, train movement between obstacles is part of the gameplay.

#### Progressive difficulty (✅ mandatory; counts are design targets)

| Chapter | Difficulty | Clues | Reasoning steps | Requirements |
|---|---|---|---|---|
| 1 | Easy → Medium | ~3–4 | ~1–2 | Teaches investigation; one clear puzzle; at least one clue that matters again later |
| 2 | Medium → Hard | ~5–6 | ~3–4 | Combine evidence; sequencing, cross-referencing, or contradiction detection; reuses at least one Chapter 1 clue |
| 3 | Hard → Very Hard | ~7–9 | 5+ | Requires evidence from Chapters 1 and 2; multi-stage deduction; unique solution; reveals the meaning of earlier evidence |

Difficulty grows through reasoning, never through shorter timers, arbitrary numbers, or unjustified hidden information. Every puzzle is solvable from its evidence, with no obscure, unfair, or ambiguous solutions.

#### Church and participant content (✅)

- Members, church activities and locations, event photographs, group memories, schedules, and anecdotes are used as evidence inside puzzles, not as unrelated trivia. For example, players compare photographs, schedules, and notes to find the order that unlocks a mechanism.
- Only verified information is used. Real members' identities, anecdotes, and events are never invented. Fictional placeholders are clearly labeled and replaced only with verified material.
- Photo consent and privacy are respected. Original private photographs are never committed to Git.
- Participants may pool their knowledge, but every solution stays logically verifiable.

#### Cooperative policy (✅)

- No individual EXP rewards or penalties, no Stage 3 ranking, no elimination, no boss HP or EXP-based attacks.
- The whole group shares one completion objective.
- Stage 1 and Stage 2 EXP, levels, and rankings stay intact.
- The finale leads into the existing final ranking and prize drawing.

**Superseded (2026-10-29):** The earlier castle, boss, race, and treasure candidate concepts, and the "Escape-Room Finale" placeholder wording. 🛠 The boss HP prototype code is kept until its removal is approved; it is not used for Stage 3.

Mechanics (investigation, evidence, puzzles, hints): `RULES.md` Section 9 and `FUNCTIONS.md` Section 14.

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