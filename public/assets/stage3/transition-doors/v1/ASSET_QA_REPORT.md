# Stage 3 transition door asset QA

Both transitions share the approved closed-door artwork in
`design-references/stage3-door-transition-concept-v1/fullscreen-refined/`.

| File | Usage | Canvas | Transparency | Edges and concept match | Result |
| --- | --- | --- | --- | --- | --- |
| `door-leaf-left.png` | Left leaf for Room 1 → 2 and Room 2 → 3 | 960×1080 | RGBA, fully opaque by design | Full-bleed intentional edges. Exact left half of the approved master. | PASS |
| `door-leaf-right.png` | Right leaf for both transitions | 960×1080 | RGBA, fully opaque by design | Full-bleed intentional edges. Exact right half of the approved master. | PASS |

Decoded pixels of each export match their corresponding source region. At
native size the leaves meet at x=960 with no gap, overlap, or additional
border. The approved open previews show the leaves over their respective
destination backgrounds. Fully opaque full-bleed leaves require no
transparent margin or halo cleanup. No unresolved art defects. Browser
composition and animation validation are part of integration.
