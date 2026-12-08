# ADR 0003 - Command bus as the only mutation surface

Status: Accepted

## Context

docs/05-architecture.md §4.2 defines the command bus (D6) as the single pipeline through which every change flows: pointer gestures, keyboard shortcuts, menu actions, palette, module commands, API calls, imports, and future agents. docs/00-index.md D6 states "Every state change is a command. Never mutate the document, the entity store or module state directly."

## Decision

All state mutations pass through the command bus: validate against Zod schema, authorise against origin and capabilities, apply via pure reducer producing the inverse command, record in undo history and outbox, then notify subscribers.

## Consequences

- Single mutation surface to test and secure
- Undo is generic across all command types
- API and UI cannot diverge
- Outbox is a log of intent, not state diffs
- No direct state mutations bypassing the bus