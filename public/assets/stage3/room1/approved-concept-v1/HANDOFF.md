# Room 1 · approved concept assets

## Approved visual references

Before changing the Room 1 projector screen, open and inspect both PNGs with Claude Code's Read tool. Resolve the following paths from the project root.

- `design-references/escape-room/room1-concept-v1/room1-investigation-concept.png` — initial projector layout.
- `design-references/escape-room/room1-concept-v1/room1-password-concept.png` — projector layout after all five masks are solved.

Use the PNGs as the visual source of truth for composition and hierarchy, and use `layout.json` for individual layer placement. Compare the rendered investigation and password states against their corresponding PNGs before reporting integration complete. The PNGs are design references only. Render the runtime screen with the individual assets and live state.

## Layer placement

The two approved reference screens are in `design-references/escape-room/room1-concept-v1/`. This package contains independent presentation layers. All coordinates below use a top-left origin on a 1920 × 1080 design canvas. The `rect` values in `layout.json` use [x, y, width, height]. Scale the canvas uniformly for 1366 × 768 and 1280 × 720.

| Layer | Placement and content |
| --- | --- |
| Room | Draw the wood backdrop with centered cover, then the lantern. These two assets reuse the existing Room 1 art. The exposed wood panels and foliage therefore differ slightly from the approved concept. |
| Header | Place the title and progress plates using the manifest. Draw the stage label, Korean title, and live progress over the plates. |
| Photograph | Draw the room photo in [140, 250, 1136, 490], then draw the frame over it. Its inner opening is transparent. The sepia placeholder is for design review or a photo-unavailable state. Keep masks and reveals aligned to the displayed photo using the existing component. |
| Ranking | Draw the panel and live heading. The five row centers are approximately y = 253, 294, 335, 376, 417. Draw rank, masked name, and level from public state. The three crown images are independent decorations. |
| Hints | Draw the panel and live heading. The five row centers are approximately y = 576, 616, 656, 696, 736. Reuse the lock icon for locked rows. Draw the hint number and public hint state in the component. |
| Mask cards | Repeat the card at x = 196, 516, 836, 1156, 1476 and y = 830. The icons in the manifest are positioned for the first card. Offset them by the same 320 px stride. Draw labels and revealed values separately. |
| Password popup | Render when the existing room state unlocks it. Place a black scrim at about 38% opacity over the room, then draw the popup shell and all five wheel images in their transparent openings. Draw the popup title and live digits over the artwork. Wheel centers are x = 733, 845, 957, 1069, 1181 at y = 572. |

Use the existing projector components and state. The text, participant data, hint content, and password digits come from the app. `layout.json` is a placement reference, so pixel coordinates may be translated into relative CSS positions for responsive scaling. The asset directory is separate from the current `v1` runtime art.

The initial and popup layer stacks were visually checked in a static composite. Verify text layout and projected legibility during integration.
