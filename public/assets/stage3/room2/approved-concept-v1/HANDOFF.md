# Room 2 · Approved visual assets

Open all three PNGs listed in `layout.json` directly from the repository root before integrating. They are the approved visual references for the photo, medallion and lock views. Compare each rendered view against its corresponding PNG. Use the individual assets and live state to render the projector.

The manifest uses a 1920 × 1080 design canvas with a top-left origin. Each rectangle is [x, y, width, height]. Apply uniform scaling and keep text, hit areas and moving pieces aligned to the same canvas.

| Layer | Integration |
| --- | --- |
| Shared | Draw `chamber`, then the title plate, phase badge and instruction plaque. Render all text live. The concealed wood was reconstructed from the reference, so its grain may differ from the concept around panel edges. |
| A · photographs | Place app-provided photos underneath `photo-board` within `photoWindows`. The four openings are fully transparent. Use the same window bounds for selection and the existing two-click swap behavior. Draw `photo-selection` above the board only for the selected slot. Draw one independent `season-*` tile at each `seasonSlots` position according to public state. |
| B · medallions | Put four `medallion-*` discs in `medallionSlots` underneath `medallion-mount`. Rotate each disc and its existing pointer/groove overlay together. The brass bezel and outer diamonds stay fixed. Keep the existing clockwise quarter-turn behavior. |
| C · lock | Put the four blank wheel faces behind `lock-mount` at `wheelSlots`. Draw the digits live. The ▲ and ▼ artwork is integrated in the mount. Use `arrowUp` and `arrowDown` for the corresponding existing operator hit areas. Keep the public display read-only. |

Keep existing puzzle state, sequencing, photo loading, answer handling and operator actions. The package is in a new folder alongside existing runtime art. The approved concept files remain visual references.

For verification, check all four photo windows with a sample image, the selected photo overlay, independent medallion rotations, all four live digits, and legibility at 1920×1080, 1366×768 and 1280×720.
