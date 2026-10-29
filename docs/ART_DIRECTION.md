# Art Direction

## 1. Visual Identity

**Art Style:** High-quality 2D pixel art  
**Primary Inspiration:** DAVE THE DIVER's attention to detail, atmosphere, color, and character expressiveness  
**Rendering:** Strictly 2D  
**Status:** ✅ Confirmed

The art direction should create an original, recognizable visual identity for Somang Salvation Train.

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
- Pixel-art locomotive and passenger carriages
- Clearly visible "소망부" lettering
- Windows showing participant characters
- Departure and arrival animations
- Stationary state during questions
- Movement triggered by the operator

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

Use individual character PNG assets for recognizable personalization, while supporting reusable body parts for basic or fallback characters.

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

### Stage 2 — Library of Memories

**Status:** ✅ Theme confirmed

Visual characteristics:

- Magical library
- Bookshelves and ancient books
- Warm lantern lighting
- Glowing books and memory-themed objects
- Question presentation through a book-like interface

### Stage 3 — Final Destination

**Status:** ⏳ Theme undecided

Potential visual concept:

- Fantasy castle
- Dramatic final location
- Distinctive award ceremony environment

These concepts remain proposals.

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

Use a gameplay view focused on the current carriage or relevant section of the train, with optional whole-train establishing shots.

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