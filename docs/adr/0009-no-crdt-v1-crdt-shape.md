# ADR 0009 - No CRDT in v1; CRDT-compatible command shape

Status: Accepted

## Context

docs/05-architecture.md §6.2 states: "The protocol is CRDT-compatible in shape (commands are keyed by stable IDs; no positional array indices in the sync payload; per-record revisions), which keeps multi-user (P2) additive. The MVP does **not** implement CRDTs." docs/06 §8.2 notes commands carry base_revision for optimistic concurrency, and the sync payload format is designed for future CRDT compatibility.

## Decision

v1 does not implement CRDTs. The command shape is designed CRDT-compatible: commands are keyed by stable UUIDv7 IDs, sync payloads use per-record revisions, and no positional array indices are used.

## Consequences

- Single-user, multi-device is MVP case; conflicts are rare and resolved simply
- No CRDT complexity in v1 codebase
- Document model is "CRDT-shaped" (per-node ownership, no array-order dependence)
- Multi-user (P2) is additive; the command log supports eventual consistency merge