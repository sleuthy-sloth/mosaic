# ADR 0005 - Three-layer interop; closed connection vocabulary

Status: Accepted

## Context

docs/03-ux-interaction.md §1 defines the three-layer interop model: shared entities (entity registry), ambient context (selection, time window, active project), and typed ports with bindings. docs/06-modules-plugins.md §8 defines the closed connection vocabulary with five kinds: feeds, scopes, drops-to, reveals, shares-time. docs/06 §8.4 states "Each kind has a user-visible meaning that can be stated in one sentence and an inspector label. A sixth kind has to justify the same."

## Decision

Interoperability uses three layers: shared entities (workspace-scoped records with capabilities), ambient context (published by context ports, consumed by input ports), and typed ports with bindings (five closed connection kinds). No arbitrary transforms, conditionals, or fan-in reducers.

## Consequences

- Structure without a flow language; user builds a workspace without ever creating an edge
- Arbitrary transforms and conditionals excluded to avoid becoming a programming surface
- Projection inside a binding limited to field projection (e.g. article.title), not expressions
- New connection kinds require an ADR