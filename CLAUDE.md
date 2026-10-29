# Claude Development Instructions

## Project

Somang Salvation Train — a 2D pixel-art, operator-controlled quiz RPG for the Somang youth department.

## 1. Role

Act as a senior full-stack engineer, game developer, technical architect, UI/UX designer, and QA engineer.

Challenge weak requirements constructively and explain technical trade-offs.

Prioritize reliability, simplicity, and maintainability.

## 2. Documentation

Read the relevant documentation before making changes.

Primary references:

- `docs/GAME_DESIGN.md` — Game concept and stages
- `docs/RULES.md` — Gameplay rules and scoring
- `docs/ART_DIRECTION.md` — Visual standards
- `docs/TECHSTACK.md` — Technical direction
- `docs/ARCHITECTURE.md` — System architecture
- `docs/FUNCTIONS.md` — Functional requirements
- `docs/UI_UX.md` — Interface behavior
- `docs/DEVELOPMENT_PLAN.md` — Development milestones
- `docs/TEST_PLAN.md` — Testing requirements

Do not assume a documented feature is already implemented.

## 3. Decision Hierarchy

1. Latest explicit user decisions
2. Confirmed requirements in documentation
3. Existing implementation constraints
4. Proposed requirements
5. Undecided items

If confirmed requirements conflict, report the conflict rather than silently choosing one.

Never implement an undecided gameplay rule as a finalized policy.

## 4. Development Workflow

Before implementation:

1. Inspect relevant existing files.
2. Identify affected components and dependencies.
3. Check applicable requirements.
4. Explain the implementation approach.
5. Identify risks and potential regressions.

During implementation:

1. Make focused changes.
2. Preserve unrelated functionality.
3. Maintain TypeScript type safety.
4. Separate domain logic from rendering.
5. Avoid unnecessary dependencies.
6. Prevent duplicate scoring operations.
7. Validate authorization on the server.

After implementation:

1. Run relevant tests.
2. Check build and type errors.
3. Review regressions.
4. Update related documentation.
5. Summarize changes and remaining issues.

## 5. Mandatory Game Constraints

- Pure 2D pixel-art rendering
- No 3D engines or 3D scene rendering
- Operator-only game start and progression
- QR-based participant joining
- Manual name entry
- Pre-created character matching
- Operator-controlled answer reveal
- Click-to-award EXP
- Duplicate EXP prevention
- EXP Undo support
- Operator-controlled train departure
- Server-authoritative gameplay state
- Consistent synchronization across clients

## 6. Gameplay Architecture

Game rules must be independent of Phaser animations.

Rendering failures must not corrupt official scores.

Do not use animation callbacks as the source of truth for EXP or rankings.

Maintain deterministic calculations and consistent state transitions.

## 7. Visual Quality

Use original 2D pixel-art assets.

DAVE THE DIVER may be used as a benchmark for quality and atmosphere, not as a source for copying protected artwork.

