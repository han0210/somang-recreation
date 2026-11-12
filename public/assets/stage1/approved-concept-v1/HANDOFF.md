# Stage 1 · Prayer Forest visual assets

Open the three PNG references listed in `layout.json` before integrating. They show the briefing, active crossword, and completion views. The manifest uses top-left [x, y, width, height] coordinates on a 1920 × 1080 design canvas. Scale all layers uniformly.

| View | Composition |
| --- | --- |
| Arrival | Draw the forest-path background, vine halves, seal plaque, train shadow and existing train, then the mission and title plates. Render the briefing and operator-start status from existing state. |
| Crossword | Draw the forest with its grass foreground, contact shadows, towers and stone frame. The tower and frame bases sit near y = 976. Render the crossword in the manifest's `tileGrid` inside `boardOpening`. The approved reference opening is fully transparent. Put the board backing and live tiles inside the opening, then render the question, choices when applicable, progress, participant content and state legend from the app. |
| Completion | Draw the same open-path background as in arrival. Use the vine halves for the existing opening effect, then clear them. Put the completed board in the left frame over its dark backing. Render completion copy and progress over the plates. Use the existing timing and departure transition. |

The 21-question, 19 × 11 board is supplied by the current application. Keep titles, team names, prompts, clues, revealed letters, progress, participant sprites, scores and state labels app-rendered. Use the existing visual assets referenced under `/assets/stage1/v3/` and the existing train sprite. Compose team plaque fills and legend swatches in the view. 

The PNGs in `design-references/` are visual references. Assemble the views with the individual layers in the manifest. Compare all three states at 1920 × 1080, 1366 × 768 and 1280 × 720, including active board clipping and contact-shadow placement.

## Approved railway revision

Use `stage1-forest-background-with-railway.png` for arrival and completion. The 1920 × 1080 asset shares the original `forest-path.png` canvas and has the rail contact line at y = 974. Open the separate train alignment preview in `layout.json` for visual comparison. The current train and seal placement in `stage1Layout.ts` is authoritative. The train stop is [589, 744, 742, 247]. Some original concept coordinates in the manifest predate that placement. Keep the crossword view on its own background.
