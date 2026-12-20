# ADR-0002: The pitch lifecycle is a state machine in the domain

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

In Shape Up a pitch is not just a document: it is shaped, put in front of the betting table, bet on (or not),
built and shipped. The tracker only stored the text, so nothing said whether a project was still an idea or
already being built, and a pitch could be rewritten after the team had committed to it.

The next steps on the roadmap (cycles with a circuit breaker, a betting table) both need to know where a pitch is.

## Options

1. **A free status field.** Any value can follow any other. Simple, but "shipped without being bet on" becomes
   possible, and every client must know the rules.
2. **A state machine in the domain.** The allowed moves are listed once, in `PitchStatus`, and `Project.moveTo`
   refuses the rest. The database only checks the set of values.
3. **A workflow engine** (e.g. a BPMN tool). Built for long processes with timers and many actors; far more than
   five states and six moves need.

## Decision

Option 2.

```
SHAPING ──pitch──▶ PITCHED ──bet──▶ BET ──ship──▶ SHIPPED
   ▲                 │  │
   └───withdraw──────┘  └──shelve──▶ SHELVED ──reshape──▶ SHAPING
```

- Only a **complete** pitch (problem, solution, rabbit holes and no-gos) can be pitched.
- The pitch and the appetite can only change while **shaping**: they are what gets bet on. To change a pitched
  one, withdraw it first. The project name stays editable.
- **Editors** shape, pitch and withdraw. **Owners** bet, shelve and ship, because those decide where the team's
  time goes. Who may make a move depends on the target state (`PitchStatus.permissionToEnter`).
- A forbidden move answers **409 Conflict**: the request is valid, it just clashes with the current state.

## Consequences

- The rules live in one place and are tested without a database; the frontend mirrors them only to hide buttons.
- Use cases and tasks stay editable in every state: scope hammering during the build is expected.
- Betting is a single owner decision for now. When the betting table arrives it will make the PITCHED → BET move
  (and attach the cycle); when cycles arrive, the circuit breaker will add BET → SHAPING for work that did not
  ship in time. Both are new moves in the same machine, not a new mechanism.
- Migration V7 starts every existing project as SHAPING.
