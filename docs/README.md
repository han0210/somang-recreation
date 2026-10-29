# Documentation Index

This directory contains the product, visual, technical, and operational specifications for Somang Salvation Train.

## Document Structure

| File | Purpose |
|---|---|
| GAME_DESIGN.md | Game concept, stages, participation rules, EXP, progression, and awards |
| ART_DIRECTION.md | Pixel-art style, train, characters, environments, and visual effects |
| TECHSTACK.md | Technology options, constraints, and selection rationale |
| ARCHITECTURE.md | System boundaries, data model, authorization, and synchronization |
| FUNCTIONS.md | Functional requirements and acceptance criteria |
| UI_UX.md | Operator, participant, and projector interface specifications |
| DEVELOPMENT_PLAN.md | Implementation phases, dependencies, and milestones |
| TEST_PLAN.md | Functional, integration, performance, and event-readiness testing |

## Source-of-Truth Policy

Each topic has one primary document.

- Game rules: GAME_DESIGN.md
- Visual requirements: ART_DIRECTION.md
- Technology choices: TECHSTACK.md
- System architecture: ARCHITECTURE.md
- Feature behavior: FUNCTIONS.md
- Screen behavior: UI_UX.md
- Development sequence: DEVELOPMENT_PLAN.md
- Verification: TEST_PLAN.md

If documents disagree, do not silently select one. Report the conflict and resolve it before implementation.

## Status Labels

### ✅ Confirmed

Approved requirements that should be preserved unless explicitly changed.

### 🟡 Proposed

Recommendations that require review before becoming requirements.

### ⏳ Undecided

Questions that have not yet been resolved.

### 🛠 Implementation

Indicates work that must be checked against the actual codebase.

Do not assume implementation status from design documentation.

## Confirmed Product Decisions

- The application is a 2D pixel-art quiz adventure.
- The main transportation concept is a train rather than a bus.
- The train is associated with the Somang department and displays "소망부".
- Participants join through a QR code.
- Participants manually enter their names.
- Names are matched to pre-created personalized characters.
- Only the operator starts the game.
- Participants answer questions verbally after raising their hands.
- The operator enters and reveals answers.
- The operator clicks a participant to award EXP.
- The train departs only when the operator advances.
- Stage 1 is Forest of Prayer.
- Stage 2 is Library of Memories.
- Stage 3 remains undecided.
- All game graphics are 2D.

## Open Decisions

- Exact event date
- Final EXP amounts
- Level progression formula
- Final award and drawing mechanism
- Stage 3 theme and mechanics
- Number of questions per stage
- Late-join policy
- Exact train composition and character dimensions
- Final real-time backend
- Detailed operator authentication approach

## Documentation Maintenance

When a requirement changes:

1. Identify its primary document.
2. Update its status.
3. Review dependent documents.
4. Update tests and development plans if necessary.
5. Record unresolved conflicts.
6. Verify implementation separately.

Avoid duplicating complete requirements across every document. Use references to the source document whenever possible.