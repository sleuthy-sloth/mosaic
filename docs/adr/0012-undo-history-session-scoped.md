# ADR 0012 - Undo history is session-scoped

Status: Accepted

## Context

docs/05-architecture.md §4.3 table shows: "Persistence: Session-scoped. Undo history is not stored across reloads in v1 (ADR-0012 records the reason: stale inverses after another device's changes are a correctness hazard)." docs/05 §4.3 also states "Remote commands do not enter the local stack."

## Decision

Undo history is session-scoped only. It is not persisted across reloads. Remote commands never enter the local undo stack.

## Consequences

- Stale inverses after another device's changes are avoided (correctness hazard)
- Undo depth is 200 steps per canvas, discarded silently when exceeded
- Undo applies to document commands and entity commands made through the UI
- Module state commands are reversible only if the module declares them so
- Text inside modules uses the module's own undo, not the global stack