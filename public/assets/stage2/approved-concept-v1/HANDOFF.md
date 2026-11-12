# Stage 2 · Memory Library approved visuals

Open the three reference PNGs in `layout.json` before integrating. Coordinates are [x, y, width, height] from the top left of a 1920 × 1080 canvas. Scale all layers with the same transform.

- Arrival uses `library-open-passage.png` and `railway-open-overlay-v3.png`. Place the mission panel on the left so the lit passage remains visible.
- Completion uses the original library wall and `railway-overlay-v3.png`. Center the completion panel horizontally. Both panels start at y = 182 and are 525 px tall.
- Both rail overlays use [0, 904, 1920, 97]. The rear and front rail top lines are at y = 940 and y = 972. The current train-wheel contact is y ≈ 972. Each overlay includes local floor shading for its paired background. Draw the matched overlay over its background, then draw the heading and message panels.
- The active quiz reference is the approved Room 1-style TOP 5 sample. Use the 1440 × 518 question frame at the recorded position. Keep question typography readable and preserve the existing short-answer, choice, image and reveal states. The sample shows a short-answer question.
- Each team has two separate podium rows, five seats per row, an empty team plaque, and reusable empty seat nameplates. Draw the row and then its clipped sprites and live nameplates. Draw the rear row first. Preserve current participant seat assignment and the approved 128 px sprite canvas scale. Use existing fallback sprite sizing. Verify tall sprites with all 20 seats filled.
- Reuse the Room 1 ranking panel and gold, silver and bronze crown PNGs referenced in the manifest. Draw the heading, column labels and live rows over the artwork. Reuse the existing public individual ranking, tie ranks, level calculation and name masking. Take up to five eligible participants, exclude the operator, and retain empty row space when fewer than five qualify. Repeated ranks use the same crown.
- Render all titles, questions, answers, participant names, scores, progress and state badges from the app. Preserve existing projector and operator behavior.
- The completion reference uses the existing library wall with a completion message. Preserve the existing transition behavior. During any later SOMANG EXPRESS animation work, align the wheels to the visible rail and verify it in motion.
- Compare the resulting views with the references at 1920 × 1080, 1366 × 768 and 1280 × 720.
