# Patience of hope

소망으로 이어지는 우리의 여정

A multiplayer, quiz-driven, 2D pixel-art adventure designed for the Somang youth department's final fellowship gathering.

## Project Overview

Patience of hope is a shared-screen quiz RPG where participants join through their smartphones, board a personalized pixel-art train, and earn experience points by answering questions during a live event.

The game is controlled by a host. Participants do not directly control their characters or submit quiz answers through their phones.

### Core Features

- 10–20 participants
- QR-code-based joining
- Manual name entry and matching to pre-created characters
- A side-scrolling pixel-art train labeled "소망부"
- Operator-controlled game start and progression
- Host-judged, in-person quiz participation
- Experience points and character leveling
- Three planned stages
- Separate operator, projector, and participant interfaces
- Real-time game-state synchronization

## Game Stages

| Stage | Name | Theme | Status |
|---|---|---|---|
| 1 | Forest of Prayer | Name and initial-letter quizzes | ✅ Confirmed |
| 2 | Library of Memories | Somang, church, member, and memory quizzes | ✅ Confirmed |
| 3 | Not finalized (working name: Final Destination) | Theme and game format to be determined | ⏳ Undecided |

## Game Flow

1. The operator opens the game lobby.
2. Participants scan a QR code.
3. Each participant manually enters their name.
4. The system matches the name to a pre-created character.
5. The participant confirms their character and boards the train.
6. The operator starts the game.
7. A question appears on the projector.
8. Participants raise their hands and answer verbally.
9. The operator enters and reveals the correct answer.
10. The operator clicks the correct participant to award EXP.
11. The operator clicks Next Question.
12. The train departs and travels to the next question location.

## Technical Direction

- React and TypeScript for application interfaces
- Phaser for 2D game rendering
- A real-time backend for synchronized multiplayer state
- Pre-created pixel-art assets
- No 3D graphics or 3D game engine

The final technology stack remains subject to architecture review.

## Documentation

See [Documentation Index](docs/README.md).

The documentation is organized into game design, visual direction, technical architecture, functionality, UI/UX, development planning, and testing.

## Decision Status

- ✅ Confirmed: approved project requirements
- 🟡 Proposed: recommendations pending approval
- ⏳ Undecided: unresolved product decisions
- 🛠 Implementation: implementation status requiring code verification

## Development Principles

1. Prioritize live-event reliability.
2. Keep operator interactions simple.
3. Preserve all confirmed requirements.
4. Separate game rules from rendering logic.
5. Avoid unnecessary features and dependencies.
6. Validate layouts for 20 participants.
7. Design recovery paths for operational errors.
8. Use original artwork and appropriately licensed assets.

## Current Project Status

🛠 The actual codebase and implementation status must be verified before development work proceeds.

Documentation alone must not be treated as evidence that a feature has been implemented.

### Baseline (reviewed 2026-10-29, commit `7330095`)

- Implemented and unit-tested: the local rules engine (EXP awards, duplicate-award rejection, Undo, levels, shared ranking, name masking) in `src/game/`.
- Working on one computer only: operator screen (`#/host`) and projector screen (`#/projector`), synchronized without a backend.
- Not implemented: backend, operator authentication, QR joining, participant screens, reconnection, operator answer entry.
- The production projector scene is still a bus. The train 소망호 (SOMANG EXPRESS) exists as a design demo (`#/train`).

Details: `docs/FUNCTIONS.md` Section 10.

## Local Development

```bash
npm install      # reinstall on each machine; node_modules is not tracked
npm run dev      # development server
npm test         # unit tests
npm run typecheck
npm run build
```