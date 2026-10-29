# UI/UX Specification

## 1. Experience Goals

Somang Salvation Train has three user interfaces:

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

"Welcome to Somang Salvation Train. Enter your name to find your character."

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

### Screen D-01 — Lobby

Display:

- Game title
- Somang train
- QR code
- Boarding count
- Newly arrived characters

Do not display operator-only controls.

### Screen D-02 — Travel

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