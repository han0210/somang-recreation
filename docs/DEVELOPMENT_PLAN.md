# Development Plan

## 1. Development Strategy

Build Somang Salvation Train incrementally.

Do not implement all visual, multiplayer, and gameplay features simultaneously.

Prioritize a working end-to-end experience before adding advanced artwork.

## 2. Development Principles

- Validate requirements before implementation.
- Maintain clear architecture boundaries.
- Implement one functional vertical slice at a time.
- Write tests for critical state transitions.
- Preserve existing working features.
- Prefer simple implementations.
- Test in realistic event conditions.
- Keep documentation synchronized with code.

## 3. Phase 0 — Repository Review

**Status:** ✅ Completed on 2026-10-29

Outcome:

- Git repository initialized; baseline commit `7330095` (no remote configured).
- Repository inventory and gap analysis recorded in `FUNCTIONS.md` Section 10, `ARCHITECTURE.md` Section 13, `ART_DIRECTION.md` Section 12, and `TECHSTACK.md` Section 14.
- Documentation aligned with the project owner's Phase 0 decisions; `RULES.md` restored.
- No application behavior was changed.

Tasks:

- Inspect current project structure.
- Identify existing frameworks and dependencies.
- Review current game implementation.
- Compare code with documentation.
- Identify unfinished or conflicting features.
- Identify reusable assets.
- Check test coverage.

Deliverables:

- Repository inventory
- Gap analysis
- Architecture recommendation
- Updated implementation roadmap

Exit Criteria:

The existing application state is understood well enough to avoid destructive rewrites.

## 4. Phase 1 — Technical Foundation

Tasks:

- Confirm framework selection.
- Define shared types.
- Establish session persistence.
- Implement authenticated operator commands.
- Create basic real-time synchronization.
- Set up automated testing.

Exit Criteria:

Operator, participant, and projector clients can connect to the same game session.

## 5. Phase 2 — Participant Joining

Tasks:

- Generate a QR joining link.
- Build name-entry interface.
- Match registered names.
- Preview characters.
- Confirm boarding.
- Synchronize the joined participant list.
- Handle duplicate joins and reconnects.

Exit Criteria:

Twenty simulated participants can join without duplicated records or lost identities.

## 6. Phase 3 — Operator-Controlled Quiz MVP

Tasks:

- Implement operator game start.
- Display the active question.
- Support answer entry.
- Implement explicit answer reveal.
- Implement click-to-award EXP.
- Prevent duplicate awards.
- Support multiple recipients.
- Implement Undo.
- Advance questions through operator commands.

Exit Criteria:

A complete question can run from display to EXP award to next-question transition without manual database changes.

## 7. Phase 4 — Train Prototype

Tasks:

- Build a simple 2D train scene.
- Display the "소망부" text.
- Place participant character placeholders.
- Implement train stop and departure.
- Add basic background scrolling.
- Synchronize scene changes with quiz progression.

Exit Criteria:

The train responds to authoritative game commands without controlling scoring logic.

## 8. Phase 5 — Twenty-Participant Layout Validation

Tasks:

- Test 10-participant layout.
- Test 15-participant layout.
- Test 20-participant layout.
- Compare carriage configurations.
- Test nickname readability.
- Test recipient highlight visibility.
- Verify projector safe zones.

Exit Criteria:

The visual layout remains readable and does not obstruct questions.

Do not finalize all personalized art assets before this phase.

## 9. Phase 6 — Stage 1 Art and Content

Tasks:

- Produce Forest of Prayer background assets.
- Prepare initial-letter question support.
- Add hint presentation.
- Integrate approved name questions.
- Add polished train and character artwork.
- Implement EXP and level-up effects.

Exit Criteria:

Stage 1 can be played from start to finish.

## 10. Phase 7 — Stage 2 Art and Content

Tasks:

- Create Library of Memories background.
- Implement text and image quiz presentation.
- Add book-inspired question visuals.
- Support approved event photographs.
- Integrate church and Somang-related content.

Exit Criteria:

Stage 2 can run without changes to the core scoring engine.

## 11. Phase 8 — Stage 3 Design

**Status:** ⏳ Blocked by product decision

Tasks after approval:

- Confirm final game concept.
- Define gameplay rules.
- Confirm scoring behavior.
- Create required assets.
- Implement ending and ceremony.

Do not implement unapproved boss mechanics.

## 12. Phase 9 — Awards and Ranking

**Status:** ⏳ Requires policy approval

Tasks:

- Confirm ranking rules.
- Confirm tie handling.
- Confirm prize allocation or drawing.
- Implement results interface.
- Test deterministic ranking outcomes.

## 13. Phase 10 — Event Readiness

Tasks:

- Run a full rehearsal.
- Test 20 physical or simulated clients.
- Verify projector layout.
- Validate operator commands.
- Test browser reloads.
- Test temporary network outages.
- Test scoring rollback.
- Verify approved content and assets.
- Prepare emergency recovery instructions.

Exit Criteria:

The game can be operated reliably through a complete simulated event.

## 14. Release Priorities

**Status:** ✅ Confirmed by the project owner on 2026-10-29

### P0 — Must be completed by the release deadline

- Operator-only game start
- QR-based participant joining
- Manual name-to-character matching
- Reliable real-time synchronization
- Correct EXP awards, duplicate prevention, and Undo
- Train departure controlled by the operator
- Functional Stage 1 and Stage 2
- Persistent game state and reconnection
- Final results and an approved prize mechanism
- Successful live-event rehearsal

### P1 — Important

- Salvation Train graphics based on the approved design reference
- Personalized pixel-art characters
- EXP and level-up animations
- Readable projector layout for 20 participants

### P2 — Optional

- Additional visual effects
- Advanced character animations
- Complex boss mechanics
- Nonessential gameplay features

If the deadline is at risk, P0 always wins over P1 and P2. Any reduction of P0 or P1 scope requires explicit approval from the project owner.

## 15. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Unstable venue network | High | Recovery and reconnection testing; check venue Wi-Fi and mobile data before Nov 10; 🟡 approved emergency fallback (Section 16.6) |
| Duplicate EXP | High | Atomic transactions, unique constraints, command IDs |
| Incorrect identity matching | High | Unique IDs, roster disambiguation, conflict handling |
| Backend not started (critical path) | High | Start backend on Oct 31 at the latest; keep the existing rules engine |
| Owner decisions or content delivered late | High | Decision and content due dates in Section 16.3 |
| Personalized art for 20 people | High | Generated fallback characters remain usable; PNGs are P1 |
| Unreadable characters | Medium | Real-display test by Nov 5 |
| Excessive art scope | High | Prototype already exists; no new art systems after Nov 9 |
| Late gameplay changes | Medium | Feature freeze on Nov 12 |
| Operator mistakes | High | Undo, clear states, rehearsals on Nov 11 and Nov 13 |
| GitHub push not yet completed | Medium | Push before backend work starts so the project has an off-machine backup |

## 16. Schedule

### 16.1 Confirmed dates

| Date | Meaning |
|---|---|
| 2026-10-29 (Thu) | Planning date |
| 2026-11-12 (Thu) | Development completion, release candidate approval, feature freeze |
| 2026-11-13 (Fri) | Full rehearsal, final verification, critical bug fixes only |
| 2026-11-14 (Sat) | Live event |

No new features after Nov 12. On Nov 13 only Critical defects (TEST_PLAN.md Section 12) may be fixed.

### 16.2 Milestones

The owner proposed the milestones in the first table. The second table is the 🟡 recommended order: backend work moves ahead of train visuals because every P0 item except the scoring engine depends on it, while the train is P1 and already exists as a demo.

| Owner proposal | Dates |
|---|---|
| Baseline and engine stabilization | Oct 29–30 |
| Train UI and visual integration | Oct 31–Nov 2 |
| Backend, QR joining, identity matching, real-time sync | Nov 3–6 |
| Stage 1 and Stage 2 content | Nov 7–9 |
| End-to-end testing and final integration | Nov 10–11 |
| Release candidate and feature freeze | Nov 12 |
| Rehearsal and critical fixes | Nov 13 |
| Live event | Nov 14 |

| 🟡 Recommended | Dates | Exit criteria |
|---|---|---|
| M1 Engine stabilization | Oct 29–30 | Command IDs, operator answer entry, live question entry, operator/public view split; unit tests pass |
| M2 Backend and authorization | Oct 31–Nov 1 | Session persisted; only the operator account can run protected commands (TC-007–010); concurrent award test passes |
| M3 Synchronization and joining | Nov 2–3 | Operator, projector, and phones share one session; QR join, name match, confirm, reconnect; 20 simulated clients (TC-031) |
| M4 Train integration | Nov 4–5 | Production projector uses the train; real-display check for 10/15/20 participants |
| M5 Stage content and results | Nov 6–8 | Stage 1 and Stage 2 playable with approved content; results screen with the approved prize mechanism |
| M6 Characters and polish (P1) | Nov 8–9 | Personalized PNGs integrated if delivered; otherwise generated fallbacks |
| M7 End-to-end and mini rehearsal | Nov 10–11 | Full automated run; real phones; mini rehearsal on Nov 11 |
| RC and freeze | Nov 12 | Release criteria (TEST_PLAN.md Section 13) met; production deployed |
| Rehearsal | Nov 13 | Full rehearsal; critical fixes only |
| Event | Nov 14 | Smoke test before the event |

### 16.3 Owner dependencies and due dates

| Item | Needed by | Blocks |
|---|---|---|
| Backend approval (Supabase proposed) and a project/account created by the owner | Oct 31 | M2, M3 |
| Operator authentication approach | Oct 31 | M2 |
| Hosting choice and account (static frontend) | Nov 3 | Phone testing |
| GitHub push completed by the owner | Oct 31 | Off-machine backup |
| Late-join policy | Nov 2 | M3 |
| Duplicate-name list in the roster | Nov 2 | M3 |
| Prize mechanism (P0) and tie effect on prizes | Nov 4 | M5 results screen |
| Stage 3: excluded, simple, or full | Nov 4 | Scope of M5 |
| Event display size, resolution, and access for a test | Nov 5 | M4 readability check |
| Approved Stage 1 names and questions | Nov 5 | M5 |
| Stage 2 questions and approved photographs | Nov 6 | M5 |
| Final roster and character photos with consent | Nov 3 (for PNGs) | M6 |
| Train palette and name-display decision | Nov 4 | M4 |

### 16.4 Critical path

Owner backend decision → M1 engine (command IDs, answer entry) → M2 backend and authorization → M3 synchronization, joining, reconnection → M5 content and results (needs approved prize mechanism) → M7 end-to-end → RC on Nov 12 → rehearsal on Nov 13.

Train graphics (M4) and personalized characters (M6) are off the critical path and can slip without blocking the event, provided the existing generated graphics are acceptable.

### 16.5 Simplifications that keep P0 intact (🟡 require approval where marked)

- Single operator account; no multi-operator support.
- Participant identity: name match plus a device token; ambiguous names resolved through the roster, not through extra screens.
- Server rules reuse the existing TypeScript engine instead of rewriting rules in SQL.
- Live question entry supports text questions only (images are prepared in advance). 🟡 approval needed
- Stage 2 "book" presentation as a styled panel rather than an animated book. 🟡 approval needed
- Participant phones show join, confirmation, and personal progress only (no live animations).

### 16.6 Emergency fallback (🟡 proposal, requires approval)

The existing single-computer mode (operator and projector windows on one laptop, no phones) can run the quiz if the venue network fails. It must be started explicitly by the operator, never automatically, and it does not support phone joining. Approval is required because TECHSTACK.md Section 11 forbids silently switching to an unsynchronized mode.

### 16.7 Scope reductions requiring approval

| Item | Status |
|---|---|
| Stage 3 is not in P0. Treating it as excluded or as a simple final question set requires a decision. | ⏳ |
| Personalized PNGs for all 20 participants may not be ready; generated fallback characters would be used for missing ones. | ⏳ |
| Emergency fallback mode (16.6) | 🟡 |
| Text-only live question entry, simplified Stage 2 book panel (16.5) | 🟡 |

## 17. Completion Definition

The project is event-ready on 2026-11-12 when:

- The operator can run the complete event without developer assistance.
- Participants can join and reconnect safely.
- EXP and rankings remain consistent.
- The projector remains readable.
- The game can recover from common operational errors.
- Approved content and artwork are loaded.
- A full rehearsal completes successfully.