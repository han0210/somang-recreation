# Salvation Train Review — Bus Concept vs Train Concept

> Written: 2026-10-29 · Translated to English during Phase 0 · Status: 🟡 Review report (not a requirements document)
> Demo: app route `#/train` (artifact "소망부 구원열차 시안"). Bus concept for comparison: `#/design2`.
> The production screens (`#/host`, `#/projector`) still use the bus and were not changed by this review.

## 1. Summary

- **The train concept is recommended.** With 20 participants, each seat is 36 px wide (72 px on a 1080p display), the same as bus option A, so readability is equivalent. Grouping by carriage number makes it easier for participants to find their own seat.
- **Recommended camera:** keep the full train in view by default, and briefly zoom the recipient's carriage to an integer 2× only when EXP is awarded. A view centered on the current carriage (ART_DIRECTION.md Section 9 alternative) is not recommended because most participants leave the screen during quizzes.
- Implementation effort is higher than the bus (about 3–4× more moving parts), but **scoring rules, persistence, and synchronization do not change.** Only the projector scene and graphics change.
- Caution: with 20 participants the train covers 96% of the screen width (926/960), so **display overscan may cut off both ends** (Section 5).

## 2. Bus vs Train

| Item | Bus option A (single deck) | Train (locomotive + 4 carriages) |
|---|---|---|
| Seat width, 20 participants | 36 px | 36 px (same) |
| Total length, 20 participants | 912 px (95% of screen) | 926 px (96% of screen) |
| Seat grouping | 1 window = 2 people | 1 carriage = 5 people, numbered carriages |
| 10 / 15 / 20 participants | 5 / 8 / 10 windows | 2 / 3 / 4 carriages — more natural |
| Theme fit | Picnic feeling | Matches the "Salvation Train" journey; stages become stations |
| Departure and arrival | Body sway, exhaust | Whistle steam, coupler jolt from front to back, coupling rod, brake sparks |
| Recipient close-up | Unclear zoom unit | Carriage is a natural zoom unit |
| Name label space | 12 px limit | 12 px limit (same) |
| Art resources | 1 bus + wheels | 1 locomotive + 1 carriage (number badge only differs) + 3 wheel sheets + coupling rod + smoke |
| Scene code size (prototype) | about 320 lines | about 420 lines (about 1.3×) |
| Moving parts, 20 participants | 2 wheels | 20 wheels + coupling rod + individual sway for 4 carriages and the locomotive |
| Performance | No issue | No issue (tens of sprites) |

## 3. Seating and Readability (4 carriages, 20 participants)

- Seat order: five per carriage starting with carriage 1 (directly behind the locomotive), left to right inside each carriage. With fewer participants, rear carriages are removed.
- Calculated for a 55-inch 1080p display (1 px ≈ 0.63 mm):
  - 32 px character head → 64 px on screen ≈ 4 cm: hair, glasses, and clothing color are distinguishable from 4 m
  - 12 px name → 24 px ≈ 1.5 cm: readable to about 3–3.8 m (difficult for back rows)
  - 15 px recipient name tag → about 1.9 cm; carriage close-up name ≈ 3 cm
- These are calculations. They must be checked on the real display at 3–5 m.

## 4. Camera Options

| Option | Strengths | Weaknesses | Assessment |
|---|---|---|---|
| A. Full train, fixed | All 20 participants always visible; easy to find yourself | Small individual size | **Recommended default** |
| B. Recipient carriage close-up (integer 2×, about 2.6 s) | Recipient face and name are large | Question panel must be hidden during the close-up | **Recommended only at the award moment** |
| C. Current carriage + occasional full shot | Large and cinematic | 15 participants are off-screen during quizzes | Not recommended |
| D. Full-train introduction at stage transitions | Strong staging | Takes time | Optional proposal |

- Zoom switches directly between 1× and 2×. Intermediate zoom levels (for example 1.3×) distort pixels.
- Following the accessibility proposal in UI_UX.md Section 9 (avoid flashing effects), the demo's screen flash was removed. A short character blink on level-up (about 0.5 s) remains and needs a decision.

## 5. Screen Mockup (1920×1080, logical 960×540)

| Area | Position | Content |
|---|---|---|
| HUD | y 8–36 | Stage / "Salvation Train, 4 cars · 20 riders" |
| Question panel | x 16–712, y 44–196 | Question, masked name, hints, answer |
| Ranking / portrait | x 724–944, y 44–196 | Top 5, replaced by the recipient portrait at the award moment |
| Train | Rail top at y 434, horizontally centered | 926 px for 20, 732 px for 15, 538 px for 10 participants |
| Progress map | y 494–528 | 3 stages × question dots |
| Close-up banner | around y 440 | "Car 3 · name · level" |

**Overscan risk:** with 20 participants only 17 px remain on each side (1.8% of the width). Options:
1. Set the display to "fit to screen" / "Just Scan" (add to the rehearsal checklist, TEST_PLAN.md TC-047)
2. Shorten the locomotive from 150 px to 130 px
3. Reduce seat width from 36 px to 34 px (characters stay 32 px)

## 6. Sprite Specifications (logical px; displayed at integer 2× on 1920×1080)

| Resource | Size | Frames | Notes |
|---|---|---|---|
| Locomotive body | 154×174 | 1 | 4 px pilot overhang; two name plates ("소망부" / "구원열차") |
| Driving wheel | 39×39 (radius 18) | 4 | Spokes advance 11.25° per frame |
| Small wheel (locomotive) | 21×21 (radius 9) | 4 | |
| Coupling rod | 48×5 | 1 | Moves along a circular path without rotation |
| Carriage body | 188×174 | 1 | Five arched windows (30×54), 16 px name plate, carriage number badge |
| Bogie wheel | 19×19 (radius 8) | 4 | Four per carriage |
| Coupler | 10×6 | 1 | |
| Smoke / steam | 16×16 | 3 (sizes) | |
| Rider character | 32×40 | 5 (expressions) | Head area 32×30 = photo-based face area |
| Rail bed | 480×90 (tiles horizontally) | 1 | Rail top = canvas y 30 |

- Hand-drawn PNG replacements should be authored at these sizes (1×); the engine scales by an integer factor.
- The palette proposed in ART_DIRECTION.md Section 3 (yellow, teal, blue) differs from the demo palette (blue carriages, red roofs, crimson locomotive). A palette decision is needed.

## 7. Scope of Applying the Train to the Production Game

| Type | Target | Work |
|---|---|---|
| New (done in demo) | `src/art/trainLayout.ts` (+ tests), `src/art/train.ts` | Reuse as is |
| Replace | `src/projector/BusScene.ts` | Bus creation → train creation; seat calculation → `trainSlot`; add departure/arrival staging |
| Modify | `src/projector/ProjectorScreen.tsx` | Lobby text ("버스에 탑승하세요!") and travel banner |
| Modify | `src/host/HostPanel.tsx` | Two button labels containing "버스 출발"; optional grouping by carriage |
| Modify | `src/art/themes/*` | Ground layer from dirt path to rail for each stage (forest done; library and Stage 3 needed) |
| Modify | `src/game/types.ts` | `seat` comment (bus-based); carriage is derived from the seat number; no data model change |
| No change | `src/game/*` engine, ranking, EXP; `src/shared/gameStore.ts` | Rules and state do not depend on the vehicle |
| Migration candidates | `src/art/bus.ts`, `src/art/busV2.ts`, `src/art/busLayout.ts`, `src/design2/*`, `src/dev/DesignDemo.tsx`, `src/art/scenery.ts` | Keep until the train replacement is tested; removal requires approval |

## 8. Documentation Follow-up

### 8.1 Current documents

The current documents contain no bus-specific requirements. Items updated or still open after Phase 0:

| Document | Item | Phase 0 result |
|---|---|---|
| GAME_DESIGN.md | Section 5: direction of travel | ✅ Added: left to right, locomotive faces right |
| GAME_DESIGN.md | Section 5: 1 locomotive + up to 4 carriages, about 5 per carriage | 🟡 Still proposed (fewer participants → fewer carriages) |
| ART_DIRECTION.md | Section 4: sprite size | 🟡 32×40 recorded as a proposal |
| ART_DIRECTION.md | Section 9: camera | 🟡 Full train + recipient close-up recorded as the proposal |
| ART_DIRECTION.md | Section 3: palette | ⏳ Open |
| UI_UX.md | Section 7: names as a separate overlay vs name plates | ⏳ Open |
| UI_UX.md | Section 9: avoid flashing | ⏳ Level-up blink decision open |
| TEST_PLAN.md | Overscan and integer scaling | 🟡 Added as TC-047 and TC-048 |

### 8.2 Bus items in the earlier Korean documents (2026-10-26)

Those documents were replaced before version control existed. For reference only:
- GAME_DESIGN: "bus stops / departs" in Sections 1–2 and the bus in Section 5 (screen layout)
- ART_DIRECTION: 2.1 (bus wheel rotation fix), Section 5 (bus and characters), 7.2–7.6 (bus options A/B layouts and specs)

### 8.3 Conflicts and their Phase 0 status

| Item | Earlier agreement / code | Phase 0 result |
|---|---|---|
| Tie handling | Shared ranking (1, 1, 3) in `src/game/ranking.ts` | 🛠 Preserved (pending verification), RULES.md Section 8 |
| Name masking | 2 of 3 characters hidden, hints in `src/game/mask.ts` | 🛠 Preserved (pending verification), RULES.md Section 9 |
| Stage 3 | Castle and boss were agreed on 2026-10-26; prototype in code | ⏳ Not finalized; prototype kept as a migration candidate |
| Stage 2 | Cave/library candidates | ✅ Library of Memories |
| Answer entry | Pre-registered answers in code | ✅ Operator enters the answer after the question is displayed; code gap recorded |
| Character production | Procedural parts | 🟡 Individual PNGs with shared animation effects |

The demo progress map still labels Stage 3 as "최후의 성". Because Stage 3 is not finalized, a neutral label such as "STAGE 3" is recommended when the train is integrated.
