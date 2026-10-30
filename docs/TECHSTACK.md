# Technology Stack

## 1. Technology Objectives

Somang Salvation Train is a real-time, operator-controlled, multiplayer web experience.

The technical architecture must prioritize:

1. Live-event stability
2. Simple operation
3. Real-time synchronization
4. Fast recovery from errors
5. High-quality 2D rendering
6. Low operating cost
7. Maintainability

The game is intended for approximately 10–20 participants.

## 2. Recommended Frontend

### React

**Status:** 🟡 Proposed

Responsibilities:

- Operator dashboard
- Participant joining interface
- Forms and controls
- Ranking panels
- Game configuration

React should not independently own authoritative multiplayer game state.

### TypeScript

**Status:** 🟡 Proposed

Responsibilities:

- Shared domain types
- Event payload validation
- UI state contracts
- Game logic correctness

Strict type checking is recommended.

### Vite

**Status:** 🟡 Proposed

Responsibilities:

- Frontend development
- Asset handling
- Production bundling

Vite is preferred for its simplicity unless existing project dependencies justify another framework.

## 3. Game Renderer

### Phaser

**Status:** 🟡 Proposed

Responsibilities:

- Train rendering
- Character sprites
- 2D scrolling environments
- Sprite animations
- Visual effects
- Stage transitions

Phaser should primarily render game state rather than decide authoritative game outcomes.

### Rendering Constraints

**Status:** ✅ Confirmed

- 2D only
- No 3D game engine
- No Three.js scene
- No 3D model pipeline
- No unnecessary physics simulation
- No real-time generative AI during gameplay

Pixel-art settings, texture filtering, scaling, and camera positioning must be tested.

## 4. Styling

### Tailwind CSS

**Status:** 🟡 Proposed

Use for responsive operator and participant interfaces.

Avoid mixing unrelated styling strategies without a clear reason.

## 5. State Management

### Zustand

**Status:** 🟡 Proposed

Use for client-side UI state and synchronized state snapshots.

Authoritative multiplayer state must remain controlled by the backend.

Do not assume local client state is trustworthy for scoring or authorization.

## 6. Backend and Real-Time Synchronization

**Status:** ✅ Supabase (Seoul region) and Vercel confirmed by the project owner on 2026-10-29. Runbook: `DEPLOYMENT.md`

Candidate platforms:

- Supabase (🟡 proposed: Postgres constraints for atomic EXP awards, row-level security for operator commands, Realtime for synchronization, and server-side functions that could reuse the existing TypeScript rules engine)
- Firebase

The selected service must support:

- Persistent game sessions
- Participant records
- Real-time game-state updates
- Restricted operator actions
- Reconnection
- Consistent EXP awards
- Event history and recovery

### Recommended Architecture

**Status:** 🟡 Proposed

Use a server-authoritative model.

The operator sends commands, and the backend validates them before updating the official game state.

The projector and participant clients receive synchronized updates.

EXP must not be awarded through client-side writes that bypass authorization or duplicate-award checks.

## 7. Authentication and Identity

### Participants

**Status:** ✅ Name-entry requirement confirmed

- Participants scan a QR code.
- Participants manually enter their names.
- The name is matched against registered member data.
- A unique participant ID is used internally.

### Security Considerations

**Status:** 🟡 Proposed

Name matching is not secure authentication.

Use a server-issued session identity after successful matching.

Define a safe process for duplicate names, impersonation attempts, and reconnecting devices.

### Operators

**Status:** ✅ Operator-only controls confirmed

Game start, EXP awards, game advancement, and administrative operations must be restricted to authorized operators.

The final authentication mechanism is undecided.

## 8. Persistence

**Status:** 🟡 Proposed

Persist:

- Game sessions
- Participants
- Character mappings
- Questions
- Current stage and question
- EXP award history
- Ranking-related data
- Game progression state

Local browser storage may be used as a convenience cache, but it must not replace authoritative server persistence in a multi-device architecture.

## 9. Testing Tools

### Vitest

**Status:** 🟡 Proposed

Use for:

- EXP calculations
- Level calculations
- Ranking rules
- State transitions
- Duplicate-award prevention
- Undo logic

### End-to-End Testing

**Status:** 🟡 Proposed

Use Playwright or an equivalent browser automation framework if appropriate.

Test operator, participant, and projector clients together.

## 10. Deployment

**Status:** ⏳ Undecided

Possible hosting:

- Static frontend hosting
- Managed backend
- Managed database and real-time services

Selection criteria:

- Reliability
- Cost
- Deployment simplicity
- Availability in the event environment
- Access control
- Recovery capabilities

## 11. Offline and Network Failure Strategy

**Status:** ⏳ Recovery policy undecided

The game uses QR-based mobile joining and real-time synchronization, which normally require network connectivity.

Full offline operation must not be promised without an explicitly designed and tested local-network or offline architecture.

### 🟡 Proposed

- Maintain durable server-side state.
- Retry interrupted connections safely.
- Display connection health to the operator.
- Restore clients from the authoritative state after reconnection.
- Provide administrative recovery procedures.
- Do not silently switch to an unsynchronized scoring mode.

## 12. Performance Targets

**Status:** 🟡 Proposed

- Test 20 concurrent participant devices.
- Optimize projector rendering for 1920×1080.
- Avoid unnecessary full-scene rerenders.
- Cache prepared visual assets.
- Keep animation state separate from score calculation.
- Minimize large image transfers during play.

Specific latency and frame-rate targets should be established after the first working prototype.

## 13. Final Decisions Pending

- Supabase versus Firebase
- Operator authentication
- Deployment service
- Database schema details
- Offline recovery policy
- Performance budgets
- Exact framework versions

## 14. Implementation Verification

### Baseline (verified 2026-10-29 from `package.json`, commit `7330095`)

| Package | Installed range | Role |
|---|---|---|
| react, react-dom | ^19.3.1 | Operator, projector overlay, demo screens |
| phaser | ^3.90.0 | 2D rendering |
| galmuri | ^2.40.3 | Korean pixel font (OFL) |
| vite | ^8.3.5 | Build |
| @vitejs/plugin-react | ^6.1.2 | Build |
| typescript | ^5.9.3 | Strict type checking |
| vitest | ^5.0.5 | Unit tests |

- Not installed: Tailwind CSS, Zustand, any backend SDK.
- No backend exists. State is an event log held in the operator browser and shared with the projector window through `BroadcastChannel` and `localStorage`.
- `node_modules` was installed inside a Linux environment; a macOS machine must reinstall dependencies before running the project.


🛠 Inspect the actual project configuration before changing dependencies.

Do not replace existing working infrastructure without first identifying the reason and migration cost.