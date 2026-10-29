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

## 14. Recommended Build Priority

1. Authoritative game state
2. QR joining
3. Character matching
4. Operator controls
5. EXP transactions
6. Reconnection and recovery
7. Train visuals
8. Stage 1
9. Stage 2
10. Stage 3 and awards

## 15. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Unstable network | High | Recovery and reconnection testing |
| Duplicate EXP | High | Atomic transactions and idempotency |
| Incorrect identity matching | High | Unique IDs and conflict handling |
| Unreadable characters | Medium | Early 20-player layout validation |
| Excessive art scope | High | Prototype before full asset production |
| Late gameplay changes | Medium | Confirm open decisions before dependent implementation |
| Operator mistakes | High | Undo, clear states, and rehearsal |

## 16. Milestones

Milestone dates remain unspecified because the event date has not been confirmed.

Do not create arbitrary deadlines.

## 17. Completion Definition

The project is event-ready when:

- The operator can run the complete event without developer assistance.
- Participants can join and reconnect safely.
- EXP and rankings remain consistent.
- The projector remains readable.
- The game can recover from common operational errors.
- Approved content and artwork are loaded.
- A full rehearsal completes successfully.