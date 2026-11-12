# Project working memory

## Official train name

Official train name (2026-11-11): **소망호 (SOMANG EXPRESS)**. Korean UI, story, and briefings use 소망호; English display text and the train's exterior lettering use SOMANG EXPRESS; documentation writes 소망호 (SOMANG EXPRESS). Never use 구원열차, 소망열차, 약속열차, Salvation Train, or Hope Train for the train. The game title stays Patience of hope. Existing file names, identifiers, and asset paths (e.g. `salvation-train.png`) are legacy and are not renamed.

## Character image work — mandatory highest-priority preflight

Before generating, editing, resizing, saving, moving, or deleting any character image, read these active documents in priority order:

1. `design-references/characters/CHARACTER_MASTER.md` — single source of truth for character design
2. `design-references/characters/WORKFLOW.md` — production procedure
3. `design-references/characters/CHARACTER_QA.md` — quality assurance
4. `design-references/characters/ROSTER.md` — character tracking
5. `design-references/characters/README.md` — project navigation

`CHARACTER_MASTER.md` is the sole and highest-priority character-production standard. `CHARACTER_STYLE_GUIDE.md`, all v3.0 production documents, and archived guides, templates, prompts, and checklists under `backup/` are historical only. Do not read, restore, reconstruct, or apply them during production. Their absence is not a blocker.

The explicitly confirmed, authoritative style master is `design-references/characters/references/master-sprite.png` (SHA-256 `592669805b72487b1abc3e3e05c9816c61f7fe31cc30ec9c891c1e0a652f0699`). Use it exclusively for visual style according to `CHARACTER_MASTER.md`. Never modify, overwrite, replace, or silently promote another asset over it. Convert the current request, `CHARACTER_MASTER.md`, the confirmed master, and the target's approved identity details into an explicit checklist or generation prompt before acting. After generation, run every visual and technical check required by `CHARACTER_QA.md`. If a result fails, do not save it as the active candidate.

The user's latest explicit request takes priority within its requested scope. Preserve all unrelated approved attributes. Never use another person's character image as an identity reference. Never promote a new draft or candidate to style master or `APPROVED` status without explicit user approval.
