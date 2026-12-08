# ADR 0016 - Client state, storage and validation: Zustand, Dexie, Zod

Status: Accepted

## Context

docs/05-architecture.md §1 table shows: "Client state: Zustand (MIT)", "Validation: Zod v4", "Local storage: IndexedDB via Dexie (Apache-2.0)". docs/05 §1 notes Zod shares between client and server via packages/schema.

## Decision

Client state management uses Zustand (MIT) with slices and a command bus. Validation is performed with Zod v4 in packages/schema, shared between client and server. Local storage for workspace documents and entities uses IndexedDB via Dexie (Apache-2.0).

## Consequences

- Zustand provides a lean store with slices for document, ui, context, runtime, sync, and history
- Zod schemas shared client/server ensures validation consistency
- Dexie wraps raw IndexedDB transactions with a more ergonomic API
- No localStorage due to size limits and lack of transactions
- OPFS (Origin-Private File System) is promising but not needed yet