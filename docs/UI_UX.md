# UI/UX Specification

## 1. Experience Goals

Patience of hope has three user interfaces:

- Participant mobile interface
- Operator dashboard
- Projector gameplay screen

Each interface must serve a distinct purpose.

## 2. UX Principles

### ✅ Confirmed

- Simple participant onboarding
- Fast operator interactions
- Clear and readable projector content
- Minimal unnecessary animations
- Consistent participant names and characters
- Immediate feedback after operator actions
- No accidental progression
- No accidental answer exposure

## 3. Participant Mobile Interface

### Screen P-01 — Join

Display:

- Game title
- Name input
- Join action
- Short instructions

Suggested copy:

"소망부 레크리에이션에 오신 걸 환영합니다!" (exact text, see `LOBBY_GAME_FLOW.md` 1.3), shown below the title "Patience of hope" and subtitle "소망으로 이어지는 우리의 여정".

### Screen P-02 — Character Confirmation

Display:

- Registered participant name
- Character preview
- Confirm action
- Error or mismatch assistance

The participant must confirm the matched character before boarding.

### Screen P-03 — Waiting

Display:

- Boarding confirmation
- Character portrait
- Train status
- Waiting message

The participant cannot start the game.

### Screen P-04 — Personal Progress

Display:

- Character portrait
- Current level
- Accumulated EXP
- Session status

### 🟡 Proposed

Display ranking only when the operator enables it.

Do not overload participant phones with unnecessary live animation.

## 4. Operator Dashboard

**Route:** `/operator` (✅ 2026-10-29). Private; operator sign-in required. The operator is a controller, not a participant (`ARCHITECTURE.md` Section 14).

### Screen O-00 — Operator Sign-In

- Account sign-in only; no QR code, name entry, or character selection.
- After sign-in, the dashboard shows a persistent status bar: session, connection, last synchronized sequence number, pending command.

### Screen O-01 — Lobby Control

Required:

- Session status
- QR code
- Joined participant count
- Participant list
- Character assignment status
- Game Start button

The operator may start before all registered members have joined.

### Screen O-02 — Live Quiz Control

The main operator interface should minimize switching between screens.

Recommended layout:

```text
+------------------------------------------+
| Stage / Question / Session Status        |
+------------------------------------------+
| Current Question                         |
| Question Media                           |
| Answer Input                             |
| [Reveal Answer]                          |
+------------------------------------------+
| Participant Selection Grid               |
| Name | Level | EXP | Award Status        |
+------------------------------------------+
| [Undo]              [Next Question]      |
+------------------------------------------+
```

Stage 1 and Stage 2 operator screens are specified in Section 13.3.

### Critical Behavior

- One click on an eligible participant awards EXP.
- The award amount comes from the active question.
- The operator must not enter EXP manually for every correct answer.
- Duplicate selections are visibly disabled.
- Undo is always accessible during active scoring.
- Next Question is distinct from EXP controls.

### Screen O-03 — Administrative Controls

Suggested functions:

- Pause
- Resume
- View connection status
- Correct participant mapping
- Review EXP history
- Adjust session state through validated recovery controls

## 5. Projector Interface

**Route:** `/display` (✅ 2026-10-29). Read-only, fullscreen on the external display.

Physical setup: one MacBook in macOS extended-display mode (not mirroring); `/operator` on the MacBook screen, `/display` fullscreen on the projector or main monitor. The two screens synchronize through the backend, so they also work in separate browsers or on separate devices.

The display never shows operator controls, sign-in prompts, sync diagnostics, or unrevealed answers.

### Screen D-01 — Lobby

Display:

- Game title
- Somang train
- QR code
- Boarding count
- Newly arrived characters

Do not display operator-only controls.

### Screen D-02 — Travel

✅ D1 (2026-10-29): never between questions of a stage. Revised 2026-11-06: between stages the projector shows the inter-stage lobby (Section 15), not a train-travel transition into the next stage; train artwork remains in the lobby and completion screens.

Display:

- Train movement
- Stage background
- Destination information
- Minimal status overlays

### Screen D-03 — Question

Display:

- Stage title
- Current question
- Optional photograph or media
- Train stopped in the environment

The official answer remains hidden until the operator reveals it.

### Screen D-04 — Answer and EXP

Display:

- Revealed answer
- Selected character highlight
- EXP gain
- Optional level-up effect

Do not animate every character simultaneously.

### Screen D-05 — Final Results

Status: ⏳ Detailed award presentation undecided

Display final rankings or prize results according to the approved award policy.

## 5.1 글꼴 (✅ 확정 2026-11-11)

- 모든 게임 화면(프로젝터 공개 화면, 참가자 휴대폰, STAGE 1·2·FINAL STAGE, 방탈출 ROOM 1–3, 엔딩, 개발용 미리보기)은 **Galmuri 픽셀 폰트**를 쓴다.
  - 본문·제목: `Galmuri11` (굵게는 Galmuri11-Bold)
  - TV에서 멀리서 읽는 큰 이름표: `Galmuri14`
- 등록: 진입점 4곳(`src/main.tsx`, `src/display/main.tsx`, `src/operator/main.tsx`, `src/join/main.tsx`)이 시작할 때 `loadFonts()`를 부른다. 새 화면·새 스테이지는 따로 부르지 않아도 된다.
- CSS: `:root`의 `--font-pixel`(= Galmuri11)을 상속한다. 새 화면에서 다른 글꼴을 지정하지 않는다. 큰 글씨가 필요하면 `var(--font-pixel-large)`를 쓴다.
- 예외: 운영자 조작 패널(`.host` 등)은 읽기 편한 시스템 글꼴을 쓴다. 단, 운영자 화면 안의 공개 화면 미리보기(방 그림 등)는 Galmuri다.
- 검사: `src/shared/fonts.test.ts` (진입점 등록, `:root` 글꼴, 게임 화면 CSS에 다른 글꼴 없음)

## 6. Visual Hierarchy

### Recommended Priority

1. Current question
2. Relevant photo or clue
3. Train and character context
4. EXP effect
5. Stage information
6. Secondary ranking information

During quizzes, visual decorations must not compete with the question.

## 7. Train and Participant Readability

### Required Tests

Compare 10, 15, and 20 participants.

Evaluate:

- Character recognition
- Window size
- Nickname legibility
- Carriage scale
- Camera framing
- EXP effect clarity

### 🟡 Proposed

Use a separate participant information overlay rather than placing every full name inside small train windows.

## 8. Responsive Design

### Mobile

- Comfortable touch targets
- Large text fields
- Clear confirmation actions
- No dependence on hover
- Robust handling of mobile browser refreshes

### Operator Laptop

- Mouse and keyboard friendly
- Large clickable participant cells
- Low navigation overhead
- Clear enabled and disabled states

### Projector

- Target 1920×1080 layout for initial validation
- Safe margins around text
- High contrast
- Readable Korean typography
- No critical text embedded at tiny pixel resolutions

## 9. Accessibility

### 🟡 Proposed

- Do not communicate EXP changes using color alone.
- Support keyboard navigation on operator controls.
- Avoid flashing effects.
- Respect reduced-motion preferences where practical.
- Use legible contrast ratios.
- Provide clear error messages.

## 10. Error States

Required UI cases:

- Unknown name
- Duplicate name
- Character asset missing
- Reconnection required
- Server disconnected
- EXP request failed
- Duplicate award blocked
- Question media unavailable
- Advance command rejected

Never display a success message before the authoritative update is confirmed.

## 11. Motion Rules

### ✅ Confirmed

- Train movement occurs only after operator advancement.
- EXP highlights the selected participant.
- Level-up uses a distinct animation.

### 🟡 Proposed

Keep all effects brief and non-blocking.

The operator should not need to wait for optional decorative effects before regaining control unless the action genuinely requires synchronization.

## 12. Implementation Status

🛠 Current screen layouts and visual assets require verification against the project codebase.

## 13. Stage 1 and Stage 2 Screens (added 2026-10-29)

Approved references: `design-references/stage1/stage1-approved.png` and `design-references/stage2/stage2-approved.png`. Build every element as an independent, state-driven component and keep the approved composition (`ART_DIRECTION.md` Section 13).

### 13.1 Screen D-06 — Stage 1 Crossword (projector)

**Design:** ✅ Approved · **Implementation:** Not started

Composition (left to right): Brothers column · crossword area · Sisters column.

- Top HUD: title plate "Patience of hope", stage plate "STAGE 1 · 기도의 숲", progress (revealed entries / total entries, with bar), informational timer.
- Clue card above the board: entry label (for example "가로 3번") and clue text. Empty-state text while no entry is selected.
- Crossword board: numbered cells, blocked cells, selected-entry highlight, revealed letters that stay visible.
- Bottom strip: replaces the mockup's answer-input bar with a non-interactive status strip (🟡 proposal: selected entry, or "정답!" after confirmation). No input fields or buttons.
- Side columns: participant cards (character, name, level, EXP progression).
- Small decorative 소망호 (SOMANG EXPRESS) train on the bottom rail (✅ D1: decorative only; it does not travel between questions).

### 13.2 Screen D-07 — Stage 2 Quiz Show (projector)

**Design:** ✅ Approved · **Implementation:** Not started

- Top HUD: title plate, stage plate "STAGE 2 · 기억의 도서관", progress (question number / stage total), informational timer.
- Group banners: "형제" left, "자매" right (display labels only; the mockup's member counts are shown, no team score).
- Central question board: category tag, question text, four numbered option cards. After the reveal the correct option is highlighted and the others are dimmed.
- Seats: two rows of five per side; each seat shows character, name, level, and an EXP counter.
- ✅ D3 image variant: the image fills the central question area (aspect ratio preserved), the question text becomes one short line above it, and the four option cards stay below in a readable size. A missing image shows a fallback panel.
- Timer at zero shows "Time Up" (시간 종료) only.

### 13.3 Operator screens for Stages 1 and 2

These controls are part of `/operator` (FR-038).

**Design:** 🟡 Proposed · **Implementation:** Not started

O-04 Stage 1 control:

- Entry list grouped by direction (number, direction, answer length, revealed state) and a small board preview.
- Selecting an entry shows its clue and the prepared answer to the operator only.
- [정답 확인] confirms the answer and reveals the cells.
- Participant grid split into left and right groups for one-click awards; Undo always visible.
- [다음 단계] moves from Stage 1 to the next stage; it is disabled while a confirmation is pending.

O-05 Stage 2 control:

- Current question, four options, and the correct option marked for the operator only.
- [정답 공개], participant grid, Undo, [다음 문제].

Shared:

- Timer controls (D4): start, pause/stop, reset; default 30 seconds; display only.
- Stage 1: [가리기] hides a wrongly revealed entry (D5). It is separate from Undo and asks for confirmation.
- [스테이지 출발] starts the next stage; this is the only control that triggers train travel (D1).
- The operator screen is never shown on the projector.

### 13.4 Display group layout and overflow

✅ D6 (2026-10-29): the approved layout (up to ten per group) is the default. The overflow rows below are a 🟡 proposal that is prepared only if the actual roster requires more than ten slots on one side.

Each side is laid out independently, in roster order (`displayOrder`). Groups are never mixed.

| Participants on one side | Stage 1 columns | Stage 2 seats |
|---|---|---|
| 1–10 | 2 columns × 5 rows (approved) | 2 rows × 5 seats (approved) |
| 11–15 | 3 columns × 5 rows; cards about two-thirds as wide; the column panel widens into the side margin, the board keeps its size | 3 rows × 5 seats; seats about 80% as tall |
| 16–20 | 4 columns × 5 rows, compact cards (bust, name, level only); requires a real-display readability test | 4 rows × 5 seats, compact; requires a readability test |

- Unused slots on a smaller side are hidden; the column frame keeps its size so the composition stays stable.
- If the final roster has at most ten per side, only the approved layout is needed. The roster split is needed by Nov 2 (`DEVELOPMENT_PLAN.md` Section 16.3).

### 13.5 Status summary

| Item | Design status | Implementation status |
|---|---|---|
| D-06 Stage 1 crossword projector | ✅ Approved reference | Not started |
| D-07 Stage 2 quiz show projector | ✅ Approved reference | Not started |
| O-04 / O-05 operator controls | 🟡 Proposed | Not started |
| Overflow layout (>10 per side) | 🟡 Conditional (D6) | Only if the roster requires it |
| Current production projector | — | 🛠 Bus scene (`src/projector/*`), to be replaced |

## 14. Stage 3 Screens (added 2026-10-29)

References: `design-references/stage3/stage3-approved.png`, `design-references/stage3/stage3-flow-approved.png`. Interactive elements are independent components, never one flattened scene image.

### 14.1 `/display` states

1. Travel: the train moves left to right through the landscape.
2. Obstacle encounter: the train stops; the obstacle and its narration appear.
3. Investigation scene: object hotspots; investigated objects are visibly marked.
4. Close-up: evidence or puzzle interface (code slots, symbol sequence, ordering cards).
5. Resolution: success feedback; the obstacle is removed. A wrong answer shows a short failure message only.
6. Departure.
7. Final arrival: all participant characters appear.

Always visible during chapters: chapter title and difficulty label, evidence inventory (collected items from all chapters), and revealed hints.

### 14.2 `/operator` Stage 3 controls

- Start Stage 3; advance to the next step (labeled with the target step: departure, obstacle, investigation, resolution, ending).
- Object list for the current chapter (investigated state); evidence list with reveal buttons for object-less evidence.
- Puzzle panel: prompt, accepted answer and solution path (private), answer input, submit, attempt history, hint buttons (level 1–3), reveal solution (with confirmation).
- Evidence inventory view; sync status.
- Trigger final ending, then finish the game for the final ranking.

### 14.3 Readability

- Readability and interactions come before decoration. Effects are P1.
- Evidence text must be readable from the back of the room. Large evidence opens as a close-up on the display.

## 15. Inter-Stage Lobby Screens (✅ approved 2026-11-06)

Flow: completion animation (about 6.5 s, existing) → inter-stage lobby → individual entry → waiting → operator starts the briefing → 게임 시작.

### 15.1 Projector (`/display`)

- After the completion animation: a provisional background (temporary reuse of the station lobby artwork; final background pending) with the portal moved to the right; the portal sign shows the next stage's approved name and a 「STAGE n 입구」 banner. Fixed camera (960 × 540 drawn at 2×), 1920 × 1080 and 1366 × 768.
- HUD (same approved frames as the initial lobby): title, 「STAGE n 입장 x / y」 (entered / participants), bubble 「오른쪽 입구로 걸어가서 입장해요!」, guide 「STAGE n 완료! … 오른쪽 (이름) 입구로 입장하세요!」, journey map highlighting the completed stage, and the QR panel (operator can hide it).
- Characters still in the lobby are shown with names; an entering character plays the existing portal entry animation and disappears. Refreshing the page shows the same state without replaying entries.
- The screen never follows the first entrant. It changes only when the operator starts the next briefing.

### 15.2 Mobile (`/join/`, landscape)

- Inter-stage lobby: the same ◀ ▶ hold controls and contextual 입장하기 (enabled near the right entrance), chips with the name and 「STAGE n 입장 x / y」, guide 「오른쪽 (이름) 입구로 걸어가 입장하기를 눌러 주세요」.
- After entering: 「(이름) 님, STAGE n 입장 완료! 다음 미션을 기다리는 중이에요…」.
- When the operator starts: 「모험이 진행 중이에요! 앞 화면을 봐 주세요.」
- First connection during a stage in progress: 「STAGE n 진행 중이에요 · 지금 참가하기」.

### 15.3 Operator (`/operator`)

- Header: 「단계 사이 로비 · STAGE a 완료 → STAGE b (이름)」.
- Status panel: entered names, names still in the lobby, number of roster members not yet joined (no connection status: positions exist only on the projector).
- 「▶ STAGE n 브리핑 시작」; if anyone is still in the lobby, a second confirmation 「정말 시작 · 로비의 k명도 함께 이동」. Then the existing 게임 시작.
- No stage-entry or entry-cancellation buttons. Participant cards show 「입구 입장」 or 「로비」; clicking a joined participant's card does nothing in the lobby (no awards). Clicking a not-yet-joined card keeps the existing boarding correction (the person becomes a participant in the lobby, not entered).
