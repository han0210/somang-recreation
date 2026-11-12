# Lobby Asset Contract and Manifest — Patience of hope

Status (2026-10-30, final): **approved Codex assets integrated** from `public/assets/lobby/` (see its README). The earlier Claude-drawn experiment art was removed from the code (recoverable from commit `a1e4ae0`).

## 0. Integration

| Asset | Size | Used as |
|---|---|---|
| `background/night-station-background.png` | 1672 × 941, opaque | Layer 1, full canvas |
| `train/salvation-train.png` | 2172 × 724 | Layer 2, scale 0.49, right side (text "SOMANG EXPRESS" drawn by the app) |
| `terrain/station-platform-layer.png` | 1672 × 941 | Layer 3, full canvas; walk line y 630 (platform top y 623) |
| `decor/station-decorations-sheet.png` | 1536 × 1024 | Lamps (row ends), 소망역 sign (text by the app), planters, two vines. Window unused |
| `portal/central-portal.png` | 1536 × 1024 | Layer 5, centred on the server portal x (836 = 480 × K), scale 0.4; "입장하기" drawn by the app |
| `ui/lobby-ui-frames-sheet.png` | 1536 × 1024 | Title, counter, guide, journey map, map title, QR panel (9-slice), speech bubble |
| `preview/lobby-approved-preview.png` | 1672 × 941 | Comparison only; never loaded at runtime |

- Code: `src/lobby/assets/lobbyArt.ts` (loading, crop bounds, placement), `src/lobby/lobbyRenderer.ts` (layer order), `src/projector/LobbyHud.tsx` (UI frames).
- The canvas renders at the asset resolution 1672 × 941 and is scaled to the screen with nearest-neighbour. Game coordinates (960 × 540) map to asset pixels × K (1.7417).
- In-memory processing only (source files untouched): alpha ≥ 230 → 255 and ≤ 20 → 0, because "opaque" pixels in the files are alpha 240–254 and edges carry a faint alpha 1–15 haze. Sheets are cropped by measured bounds. Large sprites are pre-scaled once with high-quality smoothing.
- Characters: no character asset was supplied; the existing in-game 32 × 48 sprites are drawn at exactly 2×.

Missing assets for full parity with the preview:

- Participant character sprites.
- Journey-map icons (train, forest, library, cave).
- Phone graphic for the guide panel.
- People icon for the counter.

These areas show text only. Weight: about 9.6 MB of PNG is downloaded by each phone; converting to WebP would reduce this.

## 1. What stays and what is replaced

| Layer | Files | Kept as is | Replaced by assets |
|---|---|---|---|
| Identity and entry (server) | `src/server/participantJoin.ts`, `supabase/functions/participant-join` | ✅ | — |
| Phone flow state | `src/join/joinController.ts`, `src/join/orientation.ts` | ✅ | — |
| Movement and sync | `src/lobby/lobbySync.ts`, `src/lobby/supabaseLobby.ts` | ✅ | — |
| World coordinates | `src/lobby/geometry.ts` (ground line, portal x, walk bounds, speed) | ✅ (art must follow Section 3) | — |
| Phone controls and camera | `src/join/PhoneLobby.tsx` (hold buttons, keyboard, camera follow), `phoneView`/`phoneCameraLeft` | ✅ logic | Button images |
| Projector entry detection | `detectEntries` in `src/projector/ProjectorLobby.tsx` | ✅ | — |
| Background | `src/lobby/lobbyScene.ts` | — | Background layer PNGs |
| Drawing | `src/lobby/lobbyRenderer.ts` (portal, lanterns, name tags, marker, entry effect) | Frame loop, draw order, camera transform | All drawn shapes → sprites |
| Characters | `src/art/lobbyCharacter.ts` (legs added to the bust avatar) | — | Character sprite sheets |
| Screens | `src/join/JoinApp.tsx` panels, `src/shared/GameTitle.tsx`, projector lobby panels, CSS in `src/styles.css` | Layout and text content | Panel, button, and logo images |

Planned refactor (no visual change, can be done before assets arrive):

- `lobbyRenderer` draws from a `LobbySkin` loaded from `public/assets/lobby/manifest.json`. The skin holds layers, animations, anchors, and nine-slice insets.
- A **test skin** of labeled grey boxes ("TEST — portal", "TEST — character") replaces the current procedural art. It is used in development and automated tests only.
- When an approved asset is missing, production shows the test box for that element and logs a warning. It never invents art.

## 2. Resolution and scaling

| Item | Value |
|---|---|
| Game coordinate system (code) | 960 × 540 logical units, unchanged |
| Asset authoring scale | **2×**: 1 logical unit = 2 image pixels. A full-screen layer is **1920 × 1080 px** |
| Projector | Whole lobby, fixed camera, drawn 1:1 at 1920 × 1080 (no resampling) |
| Phones (landscape) | Horizontal window that follows the participant's own character. Height = 300 logical units (bottom of the world, y 240–540), width = 300 × screen aspect (≈ 540–650 units), clamped to the world |
| Scaling filter | Nearest-neighbour for integer upscales. Smooth (high-quality) filtering for downscales on phones, because the approved references are illustration-style pixel art with soft edges, not a true pixel grid |
| Upscaled or blurry delivery | Not accepted. Deliver at exactly 2× scale |

## 3. Fixed anchors the art must respect

All values are in image pixels at 2× (logical value × 2).

| Anchor | Value | Why |
|---|---|---|
| Walk line (feet of every character) | y = **956** | Server and phones share it |
| Walkable range | x = 60 – 1860 | Edge margin |
| Portal centre | x = **960** (screen centre); portal base on the walk line | Server checks the distance to x = 960 (± 144 px). Moving the portal requires a code and server change |
| Portal enable range | ± 108 px around x = 960 | Button turns on inside this range |
| Name tag band | y = 968 – 1004 under each character | Must stay readable: no bright foreground art in this band |
| Projector QR panel zone | x 0 – 880, y 0 – 340 | UI overlay. Background only; no key art |
| Projector counter zone | x 1520 – 1920, y 0 – 240 | Same |
| Phone control zones | Bottom-left 0 – 440 × 840 – 1080 and bottom-right 1540 – 1920 × 840 – 1080 of the visible window | On-screen buttons cover these areas. They move with the camera, so the ground strip must be plain enough to sit under buttons anywhere |

## 4. Required files

Location: `public/assets/lobby/`. Names in lowercase snake case.

Format: PNG-32, sRGB, no colour-profile tricks. We convert to WebP for phones ourselves.

Transparency: hard alpha (fully opaque or fully transparent pixels) for sprites. Soft alpha only for files marked "glow".

### 4.1 Background layers (drawn in this order)

| # | File | Size | Alpha | Content | Animation |
|---|---|---|---|---|---|
| B1 | `lobby_bg_sky.png` | 1920 × 1080 | Opaque | Evening blue-purple sky, moon, stars, distant mountains | Static |
| B2 | `lobby_bg_far.png` | 1920 × 1080 | Transparent | Distant town, castle, and tree silhouettes. Optional; phones use it for slow parallax | Static |
| B3 | `lobby_bg_mid.png` | 1920 × 1080 | Transparent | Station building, trees, lamp posts (lamps unlit or lit; glow separate), rails, approved train parked behind the platform | Static |
| B4 | `lobby_ground.png` | 1920 × 1080 | Transparent | Walkable platform with its top edge at the walk line (y 956). Plain enough for name tags and phone buttons | Static |
| B5 | `lobby_fg.png` | 1920 × 1080 | Transparent | Foreground flowers and decoration at the bottom edge, drawn **over** characters, only below y 1030 | Static |
| B6 | `lobby_lamp_glow.png` | 192 × 192 | Glow | Soft warm light; code places it on each lamp and flickers it | Code-driven |
| B7 | `lobby_anchors.json` (or a list in a message) | — | — | Lamp centre points (x, y) in B3, so glows line up | — |

### 4.2 Train (lobby only, parked)

| # | File | Size | Alpha | Notes |
|---|---|---|---|---|
| T1 | Part of B3, or separate `lobby_train.png` | About 760 × 360 | Transparent | The one approved train design, used everywhere |
| T2 | `lobby_train_smoke.png` | 6 frames × 96 × 96 (strip 576 × 96) | Glow | Optional idle smoke above the chimney; 8 fps loop |

The moving train for stage transitions (body, wheel frames, connecting rod, smoke) gets its own manifest in Phase B.

### 4.3 Portal

| # | File | Size | Alpha | Animation |
|---|---|---|---|---|
| P1 | `portal_loop.png` | 8 frames × 240 × 320 (strip 1920 × 320) | Hard edges plus a glow inside the frame | 10 fps loop. Anchor: bottom centre of each frame on the walk line |
| P2 | `portal_ready.png` | 240 × 320 | Glow | Overlay shown when the participant is within entry range (brighter rim) |
| P3 | `portal_enter_fx.png` | 8 frames × 192 × 192 (strip 1536 × 192) | Glow | One-shot sparkle when someone enters (~0.8 s) |
| P4 | `portal_label_plate.png` | 260 × 72 | Hard | Plate **without text**. Code writes "입장하기" in the pixel font so the wording is exact. If the art owner prefers baked text, deliver `portal_label.png` with exactly "입장하기" |

### 4.4 Characters

Rules for every character:

- Side-view, MapleStory-style **right-facing** walking; code mirrors for left.
- Front or 3/4 idle allowed. No back-facing frames.
- No text on sprites.
- Same scale for all participants: a character is about **144 px tall** (72 logical) on the 1920 × 1080 projector.

Frame contract:

- Cell **96 × 160 px** per frame.
- Feet on row **152** in every frame (baseline). Body centred on column **48**.
- Frames in one horizontal strip, no spacing, no padding.
- Identical scale, palette, and outline between frames and between participants.

Two delivery options (the art owner chooses):

| Option | Files per participant | Shared files | Pros | Cons |
|---|---|---|---|---|
| **A. Full sheets per person** | `char_<id>_idle.png` 4 frames (384 × 160), `char_<id>_walk.png` 6 frames (576 × 160) | — | Best likeness and motion | 20 people × 10 frames; frame-to-frame consistency is hard with image generation |
| **B. Shared bodies + personal heads** (recommended for schedule) | `head_<id>.png` 96 × 96, one idle face (optional `head_<id>_blink.png`) | `body_<outfit>_idle.png` 4 frames, `body_<outfit>_walk.png` 6 frames for a few outfit variants, with `body_anchors.json` (head position per frame) | 20 single heads; consistent motion; code bobs the head with the body | Less individual clothing |

`<id>` is the official roster ID: `b01`–`b10` (형제, roster order) and `s01`–`s10` (자매), defined in `src/data/officialRoster.ts`.

### 4.5 Name tags and markers

| # | File | Size | Notes |
|---|---|---|---|
| N1 | `nametag.png` | 48 × 36, nine-slice insets 12 px | Dark plate. Code writes names in the pixel font |
| N2 | `nametag_self.png` | 48 × 36, nine-slice 12 px | Highlighted plate for "me" on the phone |
| N3 | `self_marker.png` | 2 frames × 32 × 32 | Small arrow above the own character |

### 4.6 Mobile landscape UI (`/join/`)

| # | File | Size | States | Notes |
|---|---|---|---|---|
| U1 | `btn_left.png`, `btn_right.png` | 192 × 192 each, 2 frames (strip 384 × 192) | Up, pressed | Shown at about 64–92 CSS px; must stay legible small |
| U2 | `btn_enter.png` | 340 × 168, 3 frames (strip 1020 × 168) | Disabled, ready, pressed | Without text (code writes "입장하기"), or with exactly that text |
| U3 | `ui_panel.png` | 96 × 96, nine-slice insets 24 px | — | Dialog panel for welcome, name, confirm, and entered screens |
| U4 | `ui_input.png` | 64 × 64, nine-slice 16 px | Normal, focus (2 frames) | Name input frame. The inside must be light enough for dark text |
| U5 | `ui_button_primary.png`, `ui_button_secondary.png` | 64 × 64, nine-slice 16 px, 2 frames | Up, pressed | Confirm / back buttons |
| U6 | `ui_chip.png` | 32 × 32, nine-slice 10 px | — | HUD chips (name, guide, entry count) |
| U7 | `rotate_phone.png` | 4 frames × 160 × 160 | Loop | Portrait "rotate your phone" illustration |
| U8 | `join_bg.png` (optional) | 1920 × 1080 | Opaque | Background behind registration panels. If omitted, code shows B1–B4 dimmed |

### 4.7 Projector UI and title

| # | File | Size | Notes |
|---|---|---|---|
| D1 | `panel_projector.png` | 96 × 96, nine-slice 24 px | QR panel and counter panel. The QR is generated by code on a white square (240 × 240 px plus white margin); the frame must not cover it |
| D2 | `title_logo.png` | About 1400 × 300, transparent | "Patience of hope", **exact spelling and lowercase "hope"**, warm gold. Title screen and lobby |
| D3 | `title_logo_small.png` | About 560 × 120, transparent | Same logo for panels and stage cards |
| D4 | Subtitle | — | Rendered by code in the pixel font as "소망으로 이어지는 우리의 여정" (exact), unless the art owner delivers `title_subtitle.png` with exactly that text |

## 5. Delivery checks (done by code before use)

Each check is reported back for correction, never silently "fixed" by editing the art:

- Exact image size and cell divisibility (strip width = frames × cell width).
- Baseline: the lowest opaque row is the same in every frame (± 1 px). Horizontal drift of the body centre ≤ 2 px for idle frames.
- Alpha: sprites use hard alpha; any semi-transparent halo is flagged.
- No background colour in transparent files (corner pixels are transparent).
- Scale consistency: character height 136–152 px across all participants.
- Text in delivered images matches the approved wording exactly ("입장하기", "Patience of hope").
- Weight budget for phones: lobby assets ≤ 3 MB after WebP conversion.

Allowed processing:

- Lossless crop to the cell grid.
- Atlas packing.
- WebP conversion.
- Exact 50 % downscale for phones.
- Nearest-neighbour cleanup of 1-pixel alpha fringe, **only with the art owner's approval**.

An automated check script (`npm run assets:check`) is planned. Reading PNG pixels in Node needs a small dev dependency (for example `pngjs`), which requires approval first.

## 6. Priorities and timing

| Priority | Assets | Why |
|---|---|---|
| 1 | B1, B3, B4, P1, P4, character option and at least 2 sample characters | Minimum for an approvable lobby screenshot |
| 2 | Remaining characters, N1–N3, U1–U3 | Playable phone lobby |
| 3 | B2, B5, B6, T2, P2, P3, U4–U8, D1–D3 | Polish and branding |

Suggested deadline for priority 1: **Nov 3**, so integration, comparison against the reference, and one correction round fit before the Nov 12 freeze.
