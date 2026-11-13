# Claude Development Instructions

## Project

Patience of hope — a 2D pixel-art, operator-controlled quiz RPG for the Somang youth department.

Official train name (2026-11-11): **소망호 (SOMANG EXPRESS)**. Korean UI, story, and briefings use 소망호; English display text and the train's exterior lettering use SOMANG EXPRESS; documentation writes 소망호 (SOMANG EXPRESS). Never use 구원열차, 소망열차, 약속열차, Salvation Train, or Hope Train for the train. The game title stays Patience of hope. Existing file names, identifiers, and asset paths (e.g. `salvation-train.png`) are legacy and are not renamed.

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
- `design-references/` — Approved visual references (see section 8)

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
- Stage-to-stage transition (2026-11-14, replaces the 2026-11-06 inter-stage lobby): the operator's stage completion (Stage 1 「Stage 1 완료」, Stage 2 last 「다음」) is recorded once and moves everyone directly into the next stage; the projector plays the completion animation → blackout → next-stage arrival. Stage 2 opens on its briefing and the operator only presses 게임 시작. There is no inter-stage lobby and no phone entrance 「입장하기」; old session logs that recorded the lobby still replay unchanged. The operator's manual next-stage start remains as a recovery control. No train-driven stage advance
- Server-authoritative gameplay state
- Operator observer mode: the operator is an authenticated controller (`OPERATOR` role), never a participant (`docs/ARCHITECTURE.md` Section 14)
- `/operator` (private controls) and `/display` (read-only public screen) are separate routes; the display never shows controls or unrevealed answers
- Consistent synchronization across clients

## 6. Gameplay Architecture

Game rules must be independent of Phaser animations.

Rendering failures must not corrupt official scores.

Do not use animation callbacks as the source of truth for EXP or rankings.

Maintain deterministic calculations and consistent state transitions.

## 7. Visual Quality

Use original 2D pixel-art assets.

All game screens use the Galmuri pixel font (`Galmuri11`; `Galmuri14` for large name tags). This covers the projector display, participant phones, every stage and escape room, and dev previews. The four entry points register it with `loadFonts()` (`src/shared/fonts.ts`), and CSS inherits `var(--font-pixel)` from `:root`. Do not introduce another font for game screens. Only operator control panels may use the system font. `src/shared/fonts.test.ts` enforces this. See `docs/UI_UX.md` (글꼴).

DAVE THE DIVER may be used as a benchmark for quality and atmosphere, not as a source for copying protected artwork.

## 8. Design References

Approved references (authoritative for their stage's visual layout):

- `design-references/stage1/stage1-approved.png` — Stage 1
- `design-references/stage2/stage2-approved.png` — Stage 2
- `design-references/stage3/stage3-approved.png` — Stage 3 concept reference
- `design-references/stage3/stage3-flow-approved.png` — Stage 3 12-step flow reference
- `design-references/lobby/lobby-approved.png` — Lobby (projector composition; title text in it is outdated, use "Patience of hope")
- `design-references/characters/` — approved character art only

Details: `docs/ART_DIRECTION.md` section 13.

1. Reference images are not flattened gameplay backgrounds. Never ship a reference image (or a crop of it) as a single background with UI baked in.
2. Implement every interactive or data-driven element (HUD, timer, progress, question panel, crossword board, roster cards, names, levels, EXP, buttons) as an independent component driven by game state.
3. Preserve the approved layout and composition: element placement, proportions, grouping, and visual hierarchy.
4. Actual game assets live under `public/assets/` (or are generated in `src/art/`). Never load files from `design-references/` at runtime.
5. Do not store original participant photographs in Git. Only approved, derived pixel art may be committed.
6. Do not replace, overwrite, or re-export an approved design reference without explicit user approval.
7. If a required reference image is missing, report it. Do not generate a replacement automatically.

### 8.1 Character-art production

Before generating, editing, resizing, saving, moving, or deleting any character
image, read `design-references/characters/CHARACTER_STYLE_GUIDE.md` in full.
It is the sole shared character-production standard. Older character manuals
and prompts are archived context and must not be used as parallel rules.
Preserve all unrelated approved attributes and never use another person's
character as an identity reference.

Character artwork is produced by an AI image-generation tool and approved by
the user. Claude Code performs technical post-processing only, through the
non-destructive pipeline in `design-references/characters/pipeline/` and the
tools in `design-references/characters/scripts/pipeline/` (guide §11A).
Never overwrite a registered source, approved asset, or operational sprite.

## 9. Operator and Display Separation

- The operator authenticates separately from participant registration and is never in the participant roster: no character, EXP, level, ranking, or prize eligibility.
- Never create a fake participant to represent the operator.
- Every operator command is authorized on the server. Hidden buttons and client-side role checks are not security.
- Participant and display connections can never execute operator commands.
- Unrevealed answer keys never reach the display or participant clients, including through the JavaScript bundle.
- Commands carry a `commandId` and are processed idempotently.

## 10. Stage 3 — The Missing Final Station

- A cooperative escape-room mystery in 12 steps with three chapters of increasing difficulty (`docs/GAME_DESIGN.md` Section 6).
- No individual EXP, ranking, elimination, or boss mechanics in Stage 3. The train moves between obstacles in Stage 3 only.
- Never invent church or member facts. Label placeholders.
- The display never receives answers, validation data, unrevealed hints, or future chapter data.
- Keep the boss prototype until its removal is approved.
