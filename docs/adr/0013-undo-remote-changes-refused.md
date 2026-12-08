# ADR 0013 - Undo of remote changes refused rather than merged

Status: Accepted

## Context

docs/05-architecture.md §4.3 states: "Remote commands do not enter the local stack. If a local undo would touch a record changed remotely, the undo is refused with 'This changed on another device' and offered as a redo-free no-op." docs/05 §4.3 also records the reason: "stale inverses after another device's changes are a correctness hazard."

## Decision

Remote commands never enter the local undo stack. If a local undo would affect a record changed remotely, the undo is refused with a prompt explaining the conflict, and no merge strategy is applied.

## Consequences

- Stale inverses are avoided; correctness hazard is documented
- User sees "This changed on another device" when attempting conflicting undo
- No automatic merge of conflicting operations
- User must manually reconcile divergent states across devices
- Remote changes are synced via the normal catch-up protocol, not undo