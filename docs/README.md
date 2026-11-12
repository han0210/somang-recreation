# Documentation Index

This directory contains the product, visual, technical, and operational specifications for **Patience of hope** (소망으로 이어지는 우리의 여정).

## Document Structure

| File | Purpose |
|---|---|
| GAME_DESIGN.md | Game concept, stages, participant model, progression overview |
| RULES.md | Official gameplay rules: authority, quiz progression, EXP, levels, ranking, stage rules, awards |
| ART_DIRECTION.md | Pixel-art style, train, characters, environments, and visual effects |
| TECHSTACK.md | Technology options, constraints, and selection rationale |
| ARCHITECTURE.md | System boundaries, data model, authorization, and synchronization |
| FUNCTIONS.md | Functional requirements and acceptance criteria |
| UI_UX.md | Operator, participant, and projector interface specifications |
| DEVELOPMENT_PLAN.md | Implementation phases, dependencies, and milestones |
| TEST_PLAN.md | Functional, integration, performance, and event-readiness testing |
| DEPLOYMENT.md | Supabase and Vercel setup, migration, content seeding, verification |
| LOBBY_GAME_FLOW.md | Approved lobby and game flow, audit, phased plan |
| LOBBY_ASSETS.md | Lobby asset contract and manifest requested from the art owner |
| TRAIN_REVIEW.md | Review report: bus concept vs train concept (historical; the train is now 소망호 (SOMANG EXPRESS); non-normative) |

## Source-of-Truth Policy

Each topic has one primary document.

- Game concept and stages: GAME_DESIGN.md
- Gameplay rules, scoring, levels, and ranking: RULES.md
- Visual requirements: ART_DIRECTION.md
- Technology choices: TECHSTACK.md
- System architecture: ARCHITECTURE.md
- Feature behavior: FUNCTIONS.md
- Screen behavior: UI_UX.md
- Development sequence: DEVELOPMENT_PLAN.md
- Verification: TEST_PLAN.md

TRAIN_REVIEW.md is a review report. It never overrides the documents above.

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

### 🛠 Preserved (pending verification)

Existing implemented behavior that the project owner asked to keep for now. It is not a newly approved rule. It must be re-reviewed before it is treated as final, and it must not be removed without approval.

## Confirmed Product Decisions

- Visual art is created and approved by GPT and the project owner. Code renders approved assets faithfully and never invents final artwork; temporary placeholders are for technical testing only (policy since 2026-10-30).
- Official title (approved 2026-10-30, final): **Patience of hope** — exact spelling, lowercase "hope".
- Official Korean subtitle: **소망으로 이어지는 우리의 여정** — exact wording, never paraphrased.
- Title hierarchy on major screens: English title first (primary, warm gold), Korean subtitle directly below (smaller). Small functional screens may show "Patience of hope" alone. Source of truth in code: `src/shared/branding.ts`.
- Previous working title: 소망부 구원열차 (Somang Salvation Train). It is no longer the game title. The official train name is 소망호 (SOMANG EXPRESS) (2026-11-11); "구원열차" is retired.
- The repository, Vercel project, Supabase project, routes, APIs, and environment variables keep their existing names.
- The application is a pure 2D pixel-art quiz adventure.
- The main transportation concept is a train rather than a bus.
- The train travels from left to right, and the locomotive faces right.
- The train displays the Korean text "소망부".
- Participants join through a QR code.
- Participants manually enter their names.
- Names are matched to pre-created personalized characters.
- Only the operator starts the game.
- Operator observer mode (2026-10-29): the operator is an authenticated `OPERATOR` role, never a participant; private `/operator` dashboard and read-only `/display` screen (ARCHITECTURE.md Section 14).
- Participants answer questions verbally after raising their hands.
- The question is displayed before the operator enters the answer (live-entered questions; Stages 1 and 2 use prepared answers since 2026-10-29).
- The operator explicitly reveals the answer.
- The operator clicks a participant to award EXP.
- EXP awards can be undone, and duplicate awards are prevented.
- The train appears in the lobby and boarding sequence and in the finale; it does not move between individual questions (D1, 2026-10-29). It no longer advances stages.
- Stage transitions (2026-11-06): completing Stage 1 or 2 plays the completion animation and moves everyone into a shared inter-stage lobby; each participant walks right and enters the next-stage entrance individually; only the operator starts the next briefing and 게임 시작 (RULES.md Section 9, FR-050).
- Stage 1 is Forest of Prayer: a numbered crossword built from manually prepared puzzle data (2026-10-29).
- Stage 2 is Library of Memories: a four-option multiple-choice quiz show (2026-10-29).
- Stages 1 and 2 show Brothers (left) and Sisters (right) as display groups only; the game is an individual competition with no team scoring (2026-10-29).
- The timer is informational only: 30 seconds by default, started, paused, and reset only by the operator (D4).
- Stage 2 supports text and image four-choice questions (D3). Wrongly revealed crossword entries can be hidden again (D5). Up to ten participants per display group; overflow only if needed (D6). The crossword format is provisional (D2).
- Approved visual references: `design-references/stage1/stage1-approved.png`, `design-references/stage2/stage2-approved.png`.
- Stage 3 is "The Missing Final Station (사라진 종착역)": a cooperative, EXP-free escape-room mystery in 12 steps with three chapters of increasing difficulty; the train moves between obstacles in Stage 3 only; Stage 3 P0 is part of the release (2026-10-29). Individual puzzles and narrative details are refined during implementation.
- Event date: 2026-11-14 (Sat). Development completion and feature freeze: 2026-11-12 (Thu). Full rehearsal: 2026-11-13 (Fri). See DEVELOPMENT_PLAN.md Section 16.
- Release priorities P0 / P1 / P2 are defined in DEVELOPMENT_PLAN.md Section 14.

## Preserved Rules (pending verification)

- Shared ranking for tied scores (RULES.md Section 8)
- Existing participant name-masking code (RULES.md Section 9); no longer used by Stage 1

## Proposed, Not Finalized

- Supabase as the backend
- 32×40 character sprites
- Individual character PNGs with shared animation effects
- Full-train camera with a close-up of the EXP recipient
- Train transitions of about 2–3 seconds
- EXP values of 50 / 75 / 100 by difficulty
- Level formula `1 + floor(exp / 100)`

## Open Decisions

- Stage 3 puzzle script and verified material, time budget, art production, boss prototype removal (DEVELOPMENT_PLAN.md Section 20.4, D8, D10–D12). Pending discrepancy: the official content still contains the demo Stage 3 quiz 「최후의 성」; the approved Stage 3 is 「STAGE 3 — 사라진 종착역」 (only the inter-stage entrance uses the approved name so far)
- Final inter-stage lobby background (current station artwork is provisional; approved stage artwork or Codex assets)
- Final award and drawing rules (P0: needed by 2026-11-04)
- Late-joining eligibility details
- Final EXP balance and level progression
- Exact train composition and character dimensions
- Operator authentication approach
- Final real-time backend
- Number of questions per stage
- Final Stage 1 crossword content and size (D2 provisional)

## Documentation Maintenance

When a requirement changes:

1. Identify its primary document.
2. Update its status.
3. Review dependent documents.
4. Update tests and development plans if necessary.
5. Record unresolved conflicts.
6. Verify implementation separately.

Avoid duplicating complete requirements across every document. Use references to the source document whenever possible.

## Change Log

- 2026-11-06 — Inter-stage lobby approved and implemented locally: automatic group transfer after Stage 1/2 completion, individual right-side entry (`ENTER_STAGE`), operator-only next-stage start, late-arrival and reconnection policy; CLAUDE.md, GAME_DESIGN 5A, RULES 4 and 9, FUNCTIONS FR-016/FR-023/FR-050, UI_UX 15, ARCHITECTURE 5/8/14, TEST_PLAN TC-098–TC-110, LOBBY_GAME_FLOW 1.7, STAGE1_CROSSWORD and STAGE2_LIBRARY updated.

- 2026-10-30 — Supabase backend prepared: migration with RLS, server-authorized `game-command` function, operator sign-in, Realtime display, publishable-key support, content seed tool; DEPLOYMENT.md added.
- 2026-10-29 — Stage 3 final specification "The Missing Final Station": 12-step flow, investigation/evidence/puzzle/hint systems, Stage 3 train exception, Stage 3 P0; FR-043–FR-049, TC-084–TC-097, DEVELOPMENT_PLAN Section 20; references stage3-approved.png and stage3-flow-approved.png registered.
- 2026-10-29 — Stage 3 escape-room format and progressive difficulty curve approved; FR-043–FR-044, TC-079–TC-083, DEVELOPMENT_PLAN Section 20; boss concept superseded. Concept image not yet in the repository.
- 2026-10-29 — Operator observer mode approved (Option A): `/operator` and `/display`, server-side authorization, answer confidentiality; FR-037–FR-042, TC-069–TC-078, DEVELOPMENT_PLAN Section 19. Engine S0–S1 completed.
- 2026-10-29 — Decisions D1–D6 resolved (train between stages only, provisional crossword format, image questions, operator-controlled timer, reveal rollback, conditional overflow); FR-036 and TC-064–TC-068 added.
- 2026-10-29 — Stage 1 and Stage 2 requirements aligned: crossword and multiple-choice gameplay, display groups, informational timer; implementation plan in DEVELOPMENT_PLAN.md Section 18; new FR-028–FR-035 and TC-049–TC-063.
- 2026-10-29 — Design references registered: `design-references/stage1/stage1-approved.png` and `design-references/stage2/stage2-approved.png` approved; reference rules added to ART_DIRECTION.md section 13 and CLAUDE.md section 8.
- 2026-10-29 — Release schedule added: event Nov 14, freeze Nov 12, rehearsal Nov 13; priorities P0–P2; test and rehearsal schedule.
- 2026-10-29 — Phase 0 alignment: RULES.md restored (truncated tail reconstructed) and added to this index; confirmed, preserved, proposed, and undecided items synchronized across documents; TRAIN_REVIEW.md translated to English.
