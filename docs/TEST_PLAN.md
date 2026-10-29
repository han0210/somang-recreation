# Test Plan

## 1. Testing Objective

Verify that Somang Salvation Train operates reliably during a live event with 10–20 participants.

Testing must prioritize scoring correctness, operator control, identity matching, synchronization, and recovery.

## 2. Test Categories

- Unit tests
- Integration tests
- End-to-end tests
- Multi-client synchronization tests
- Visual layout tests
- Performance tests
- Recovery tests
- Operator rehearsal tests

## 3. Participant Registration Tests

### TC-001 — Valid Registration

Given a registered participant enters the correct name, the correct character must be shown.

### TC-002 — Unknown Name

An unregistered name must not be silently associated with another participant.

### TC-003 — Whitespace Normalization

Names with harmless whitespace differences must resolve consistently.

### TC-004 — Duplicate Registration

Repeated attempts to join as the same participant must not create duplicate progression records.

### TC-005 — Reconnection

A participant who reloads or reconnects must retain the correct identity, character, level, and EXP.

### TC-006 — Ambiguous Name

Duplicate registered names must trigger an explicit resolution process.

## 4. Operator Authorization Tests

### TC-007 — Game Start Permission

An authorized operator can start the game.

A participant client cannot start the game, including by directly requesting protected backend operations.

### TC-008 — EXP Permission

Only authorized operator commands can modify EXP.

### TC-009 — Advance Permission

Participant clients cannot advance questions or stages.

### TC-010 — Answer Reveal Permission

Participants cannot reveal hidden official answers.

## 5. Quiz Flow Tests

### TC-011 — Question Display

The projector shows the correct active question.

### TC-012 — Hidden Answer

The answer remains hidden before the operator reveals it.

### TC-013 — Answer Entry

The operator can enter and modify the answer as permitted by the current phase.

### TC-014 — Answer Reveal

The official answer becomes visible only after an authorized reveal command.

### TC-015 — No Correct Recipient

The operator can advance without awarding EXP.

### TC-016 — Multiple Correct Recipients

Multiple eligible participants can receive EXP for the same question.

## 6. EXP and Level Tests

### TC-017 — Single Award

One valid award increases the intended participant's EXP by the configured amount.

### TC-018 — Rapid Double Click

Rapid repeated clicks do not produce duplicate EXP.

### TC-019 — Network Retry

Retransmitting the same award command does not duplicate the transaction.

### TC-020 — Undo

Undo reverses the correct award and recalculates the derived level.

### TC-021 — Double Undo

Repeated reversal requests do not subtract EXP twice.

### TC-022 — Level Boundary

EXP near a level threshold is calculated correctly.

### TC-023 — Ranking Consistency

Ranking is based on authoritative state and reflects award reversals.

## 7. Train and Stage Tests

### TC-024 — Game Start Animation

The train begins moving only after the operator starts the game.

### TC-025 — Question Stop

The train remains stopped while a question is active.

### TC-026 — EXP Without Departure

An EXP award must not trigger travel.

### TC-027 — Next Question

The operator's Next Question command triggers the intended travel transition.

### TC-028 — Repeated Advance

Repeated or delayed advance commands must not skip questions.

### TC-029 — Stage Transition

Stage 1 and Stage 2 load their correct environments and question sets.

### TC-030 — Animation Failure

A rendering or animation failure must not duplicate or erase gameplay transactions.

## 8. Multi-Client Tests

### TC-031 — Twenty Clients

Twenty clients join the same session without identity collisions.

### TC-032 — Consistent EXP

All connected interfaces eventually display the same authoritative EXP after successful transactions.

### TC-033 — Out-of-Order Messages

Stale updates do not overwrite newer game state.

### TC-034 — Projector Reload

Reloading the projector does not restart the game.

### TC-035 — Operator Reload

Reloading the operator dashboard restores the current game session.

### TC-036 — Temporary Disconnection

Disconnected clients recover the correct state after reconnection.

## 9. Visual Validation

### TC-037 — Ten Characters

The train layout remains readable with ten participants.

### TC-038 — Fifteen Characters

The train layout remains readable with fifteen participants.

### TC-039 — Twenty Characters

The train layout remains readable with twenty participants.

### TC-040 — Character Highlight

The correct recipient is visually distinguishable without excessive effects.

### TC-041 — Korean Typography

Korean questions, names, and "소망부" lettering render correctly.

### TC-042 — Projector Readability

Question text remains readable at the intended projector resolution and viewing distance.

### TC-043 — Pixel Consistency

Sprites do not show unacceptable blurring, scaling artifacts, or inconsistent pixel density.

### TC-047 — Projector Safe Area (🟡 Proposed)

On the actual event display, the full train (including the first and last carriages) and all text stay inside the visible area. Check the display's overscan or "fit to screen" setting during rehearsal.

### TC-048 — Integer Pixel Scaling (🟡 Proposed)

On the actual event display resolution, sprites are scaled by an integer factor or show no visible uneven pixels.

## 10. Content and Privacy Tests

### TC-044 — Approved Personal Content

Only approved names, photographs, and character likenesses appear in production content.

### TC-045 — Missing Image

Missing question or character images show a safe fallback.

### TC-046 — Private Data Exposure

Participant clients do not receive unnecessary sensitive administrative data.

## 11. Event Rehearsal

A complete rehearsal should include:

1. Starting a new session
2. Displaying the QR code
3. Joining with multiple phones
4. Matching personalized characters
5. Starting the game as operator
6. Playing Stage 1
7. Playing Stage 2
8. Awarding EXP
9. Undoing an incorrect award
10. Advancing questions
11. Recovering after a projector reload
12. Recovering after a temporary connection failure
13. Completing the approved final stage (if Stage 3 is approved)
14. Displaying final results and running the approved prize mechanism
15. Starting the emergency fallback mode (only if approved, see DEVELOPMENT_PLAN.md Section 16.6)

## 12. Severity Levels

### Critical

- EXP corruption
- Unauthorized score changes
- Session loss
- Incorrect participant identity
- Inability to advance the game

### Major

- Broken question rendering
- Incorrect synchronization
- Unrecoverable operator mistake
- Missing essential characters

### Minor

- Decorative animation defects
- Cosmetic spacing issues
- Nonessential visual inconsistencies

## 13. Release Criteria

A release candidate must satisfy:

- No unresolved critical defects
- Reliable EXP accounting
- Successful operator authorization tests
- Working reconnect and restore paths
- Successful twenty-client test
- Acceptable projector readability
- Complete end-to-end rehearsal

## 14. Test and Rehearsal Schedule

Confirmed dates: release candidate and feature freeze on 2026-11-12, full rehearsal on 2026-11-13, event on 2026-11-14.

| Date | Activity | Test cases |
|---|---|---|
| Oct 29–30 | Unit tests for command IDs, answer entry, live question entry, view split | TC-012–023 |
| Oct 31–Nov 1 | Backend authorization and concurrency tests | TC-007–011, TC-018–019, TC-021 |
| Nov 2–3 | Joining, reconnection, 20 simulated clients, stale messages | TC-001–006, TC-031–036 |
| Nov 4–5 | Train scene and real-display readability | TC-024–028, TC-037–043, TC-047–048 |
| Nov 6–8 | Stage content and results | TC-029, TC-044–046, ranking checks |
| Nov 9 | Animation-failure and recovery tests | TC-030, TC-034–036 |
| Nov 10 | Full automated end-to-end run; real phones on the venue-like network | All P0 cases |
| Nov 11 | Mini rehearsal with the operator and a few participants | Section 11 steps 1–12 |
| Nov 12 | Release gate: Section 13 criteria; production deployment check | Release criteria |
| Nov 13 | Full rehearsal at the venue if possible; critical fixes only, each followed by a re-run of the affected tests | Section 11 |
| Nov 14 | Smoke test before doors open: QR join with two phones, one award and Undo on a test session, projector reload | TC-001, TC-017, TC-020, TC-034 |

Rules after the feature freeze:

- Only Critical defects (Section 12) may be fixed on Nov 13.
- Every fix is followed by the unit tests and the affected end-to-end cases.
- The event session is created fresh on Nov 14; rehearsal data is not reused.

## 15. Test Status

🛠 These are planned test cases.

No test result should be marked as passed until it has been executed against the actual application and its result recorded.