# Patience of hope — Top-Center QR Panel Design Report

## Preview basis

- Canvas: 1672 × 941 px
- Base lobby: `lobby-character-preview-유영훈-박예은-v1.png`
- QR panel source: existing panel artwork from `Claude outputs/3-projector-qr-shown.png`
- No new QR code was generated and the QR pattern was not edited.

## Recommended placement

| Property | Value |
| --- | ---: |
| X | 676 px |
| Y | 12 px |
| Width | 320 px |
| Height | 360 px |
| Horizontal center | 836 px |

Coordinates use the upper-left corner as `(0, 0)`.

For responsive implementation later, the panel center should remain at `50%` of the viewport width. At the reference resolution, this is `x = (1672 - 320) / 2 = 676`.

## Visual review

- The panel sits in the 12 o'clock position above the portal and does not overlap the title or participant counter.
- It covers part of the moon, sky, rear train, and the portal's upper cross/arch. The portal vortex and character movement platform remain visible.
- The panel ends at y = 372 px, above the main portal opening and well above the character baseline.
- The QR artwork retains its white quiet zone and high-contrast black modules. Decorative glow was intentionally omitted around the QR area.
- The visible state is suitable as a placement preview. Final scan reliability should still be verified on the actual projector/display size using the live, unchanged QR renderer.
- The hidden state is an unchanged copy of the approved lobby preview, so all original scenery is restored when the panel is hidden.

## Restrictions observed

- Design previews only; no React, Phaser, Supabase, database, QR logic, gameplay, deployment, or repository publishing changes were made.
- No existing files were modified or deleted.
