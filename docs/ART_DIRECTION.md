# Art Direction

## 1. Visual Identity

**Art Style:** High-quality 2D pixel art  
**Primary Inspiration:** DAVE THE DIVER's attention to detail, atmosphere, color, and character expressiveness  
**Rendering:** Strictly 2D  
**Status:** ✅ Confirmed

The art direction should create an original, recognizable visual identity for Patience of hope.

The reference game is a quality benchmark, not a source of reusable characters, environments, sprites, or UI designs.

## 2. Core Visual Principles

### ✅ Confirmed

- Pure 2D pixel-art environments
- Detailed and expressive character designs
- Warm and friendly visual tone
- Strong silhouette readability
- Rich but controlled color palettes
- Clear Korean text rendering
- Minimal unnecessary animation
- Consistent proportions and art style

### Not Allowed

- 3D models
- 3D environments
- Three.js-based scenes
- Perspective-based 3D game rendering
- Unlicensed extraction of existing game assets
- Direct recreation of DAVE THE DIVER artwork

2D parallax scrolling is permitted.

## 3. Main Train Design

### ✅ Confirmed

The game's central visual object is the Somang train.

Required characteristics:

- Horizontal side-view train
- The train travels from left to right, and the locomotive faces right
- Pixel-art locomotive and passenger carriages
- Clearly visible "소망부" lettering
- Windows showing participant characters
- Departure and arrival animations
- Stationary state during questions
- Movement triggered by the operator
- ✅ D1 (2026-10-29): the train appears in the lobby and boarding sequence, between stages, and in the finale; no train movement occurs between individual questions; small decorative train elements in the approved stage screens may remain
- 🟡 Inter-stage lobby background (2026-11-06): PROVISIONAL. The station lobby artwork is temporarily reused unchanged; only the portal position (right side) and app-rendered labels (next stage name, 「STAGE n 입구」) differ. No new artwork was created. The final background is pending (reuse of suitable approved stage background artwork, or Codex-provided assets); replacing it must not change movement, entrance positions, entry checks, or game state.

### 🟡 Proposed

- One locomotive and four passenger carriages
- Approximately five participants per carriage
- Warm yellow, teal, and blue accent colors
- Gentle exhaust or steam animation
- Frame-based wheel animation
- Small body movement during travel

### Technical Art Considerations

Avoid arbitrary rotation of low-resolution pixel artwork if it introduces blurred or inconsistent pixels.

Prefer hand-authored sprite frames or pixel-aligned animation techniques.

## 4. Character Art

### ✅ Confirmed

Characters are based on pre-created artwork reflecting approved participant photographs.

Each character should preserve recognizable visual features where possible:

- Hairstyle
- Glasses
- Clothing style
- Distinctive accessories
- General expression
- Recognizable silhouette

### Recommended Asset Structure

- Transparent character PNG
- Train-seat character sprite
- Optional enlarged character portrait
- Optional expression variations
- Shared visual effects for EXP and level-up events

### 🟡 Proposed

- Character sprites of 32×40 pixels (head area 32×30), displayed at an integer scale.
- Individual character PNGs for recognizable personalization, combined with shared animation effects (EXP, level-up, highlight).
- Reusable body parts only for basic or fallback characters.

A purely procedural body-part system is not mandatory.

### ⏳ Undecided

- Final sprite width and height
- Exact portrait dimensions
- Character animation frame counts
- Whether full portraits are needed for every participant

Do not lock the character height to 24 pixels before validating the actual screen layout.

## 5. Stage Environments

### Stage 1 — Forest of Prayer

**Status:** ✅ Theme confirmed

Visual characteristics:

- Green woodland
- Warm daylight
- Trees, grass, and distant hills
- Railway and station elements
- Calm, welcoming atmosphere

Approved reference (2026-10-29): `design-references/stage1/stage1-approved.png`. Sky, castle walls, and forest stay restrained behind a central crossword board on a stone frame. Two stone tower columns with arched windows hold the participant cards. Wooden and blue plates form the HUD. A small decorative train runs on the bottom rail.

### Stage 2 — Library of Memories

**Status:** ✅ Theme confirmed

Visual characteristics:

- Magical library
- Bookshelves and ancient books
- Warm lantern lighting
- Glowing books and memory-themed objects
- ~~Question presentation through a book-like interface~~ (superseded on 2026-10-29)

Approved reference (2026-10-29): `design-references/stage2/stage2-approved.png`. A dim blue library stage with bookshelves, wall lamps, and spotlights forms a quiz-show set. It has a large central question board, blue and magenta group banners with open-book emblems, and two rows of five quiz desks per side, each with a name plate and an EXP counter.

### Stage 3 — The Missing Final Station

**Status:** ✅ Theme approved (2026-10-29): original 2D pixel-art fantasy railway mystery

References: `design-references/stage3/stage3-approved.png` (concept) and `design-references/stage3/stage3-flow-approved.png` (12-step flow), inspected 2026-10-29. They are visual references, not backgrounds or specifications.

Visual states: travel, obstacle, investigation, close-up, resolution, departure, final arrival.

Chapter scenes in the reference:

- Chapter 1: night station with a clock, signal, and notebook.
- Chapter 2: sealed stone tunnel with a symbol door, photographs, and posters.
- Chapter 3: sealed final station with a compass emblem, chains, a map, and a final mechanism.
- Ending: dawn arrival at the station with all characters.

Rules:

- Stay consistent with Stages 1–2. The train moves left to right with the locomotive facing right.
- Readability comes before decoration.
- Photographs in the reference are illustrations only. Real event photographs need consent.

## 6. Background Layers

### 🟡 Proposed

Each environment may use:

1. Far background
2. Mid-distance landscape
3. Near landscape
4. Track and ground layer
5. Foreground decoration

Layer movement speeds should create depth using 2D parallax.

Do not implement unnecessary layers that do not materially improve the visual result.

## 7. Animation Design

### ✅ Confirmed

- EXP effect applies only to the selected participant.
- Level-up uses a distinct short animation.
- The train moves after the operator advances.
- Characters should remain visually calm during quizzes.

### 🟡 Proposed

- EXP effect duration: approximately 0.5–1 second
- Level-up effect duration: approximately 1–2 seconds
- Train transition duration: approximately 2–3 seconds
- Subtle idle animation
- Frame-based train-wheel animation

All durations require testing.

## 8. Typography and UI

Use clear typography for Korean names and quiz questions.

Pixel-style decorations may be used for:

- Borders
- Labels
- Stage indicators
- Decorative buttons
- Character information panels

Avoid sacrificing readability for pixel authenticity.

Large projector text should be readable from the back of the event space.

## 9. Camera and Layout

### Required Validation

Produce and compare scenes containing:

- 10 participants
- 15 participants
- 20 participants

Test:

- Character visibility
- Name readability
- Carriage visibility
- Train-to-background scale
- Camera framing
- Projector safe margins

### 🟡 Proposed

- Full-train camera during quizzes so every participant stays visible.
- A brief close-up of the EXP recipient's carriage at an integer zoom (2×), switched without intermediate zoom levels.

Alternative considered: a gameplay view focused on the current carriage with occasional whole-train shots. It hides most participants during quizzes (see `TRAIN_REVIEW.md` Section 4).

Final camera rules must be confirmed through visual testing.

## 10. Asset Production

Recommended order:

1. Art-style reference sheet
2. One character prototype
3. One carriage prototype
4. Train layout with placeholders
5. Twenty-participant layout test
6. Stage 1 background
7. EXP and level-up effects
8. Stage 2 background
9. Remaining participant characters
10. Stage 3 art after approval

## 11. Asset Quality Requirements

- Consistent pixel density
- Transparent backgrounds where appropriate
- Nearest-neighbor scaling where needed
- No unintentionally blurred edges
- Clear visual ownership and licensing
- Consistent lighting direction
- Minimal texture noise
- Correct Korean lettering

## 12. Implementation Status

🛠 Existing art assets and rendering code have not been independently verified by this document.

The actual project must be inspected before replacing assets or changing animation systems.

### Baseline (reviewed 2026-10-29, commit `7330095`)

- All current graphics are code-generated placeholders (`src/art/*`). There are no PNG assets yet.
- The production projector scene is still a bus with 24×32 characters (`src/projector/BusScene.ts`).
- A 소망호 (SOMANG EXPRESS) train prototype with 32×40 characters exists only in the demo route `#/train` (`src/design3/*`, `src/art/train.ts`, `src/art/trainLayout.ts`).
- The production scene still uses a screen flash on level-up and stage transitions longer than 3 seconds. Both differ from the proposals above.
- Phaser `Scale.FIT` produces non-integer scaling on displays that are not 1920×1080 (for example 1366×768). This must be tested on the event display.

## 13. Design References

Approved design references are stored in `design-references/`:

| Path | Status | Purpose |
|---|---|---|
| `design-references/stage1/stage1-approved.png` | ✅ Confirmed | Authoritative visual reference for Stage 1 (Forest of Prayer, crossword) |
| `design-references/stage2/stage2-approved.png` | ✅ Confirmed | Authoritative visual reference for Stage 2 (Library of Memory) |
| `design-references/stage3/stage3-approved.png` | ✅ Approved concept reference (inspected) | Stage 3 concept |
| `design-references/stage3/stage3-flow-approved.png` | ✅ Approved flow reference (inspected) | Stage 3 12-step flow |
| `design-references/characters/` | ⏳ Undecided | Approved character art references only (no original photographs) |

An approved reference defines layout, composition, palette, and atmosphere for its stage. Where it conflicts with a confirmed gameplay rule or a mandatory constraint in `CLAUDE.md` (for example operator controls shown on the projector), report the conflict instead of copying it.

Rules:

1. Reference images are not flattened gameplay backgrounds. Never ship a reference image (or a crop of it) as a single background with UI baked in.
2. Implement every interactive or data-driven element (HUD, timer, progress, question panel, crossword board, roster cards, names, levels, EXP, buttons) as an independent component driven by game state.
3. Preserve the approved layout and composition: element placement, proportions, grouping, and visual hierarchy.
4. Actual game assets live under `public/assets/` (or are generated in `src/art/`). Never load files from `design-references/` at runtime.
5. Do not store original participant photographs in Git. Only approved, derived pixel art may be committed.
6. Do not replace, overwrite, or re-export an approved design reference without explicit user approval.
7. If a required reference image is missing, report it. Do not generate a replacement automatically.

### Design status vs implementation status (2026-10-29)

| Element | Design | Implementation |
|---|---|---|
| Stage 1 composition (crossword, side towers, HUD) | ✅ Approved reference | Not started |
| Stage 2 composition (quiz board, banners, desks) | ✅ Approved reference | Not started |
| Personalized character art | ⏳ `design-references/characters/` has no approved file yet | Generated placeholders (`src/art/chibi.ts`) |
| Stage 3 Missing Final Station | ✅ Concept and flow references approved | Engine core in progress; screens not started (boss prototype unrelated) |

Preserve in implementation:

- Original high-quality 2D pixel art
- The approved screen composition
- Readable Korean quiz text, validated on the event display (the bundled Galmuri fonts; any new font requires approval)
- Personalized characters on the left and right
- Calm backgrounds that do not compete with the question
- Minimal effects: one short EXP effect on the recipient, a level-up effect only when a level changes, no screen flashes
