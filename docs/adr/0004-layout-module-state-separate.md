# ADR 0004 - Layout and module state stored separately

Status: Accepted

## Context

docs/05-architecture.md §3.2 shows the engine document model where frames carry geometry (x, y, w, h, z) and instances carry module identity and config. "Geometry changes never touch config and vice versa (so a resize cannot invalidate a module's state)." docs/07-data-api.md §1 principle 2 states "Layout, module state, entities and plugin metadata have separate tables and separate write paths (D7). A frame move never rewrites a note body."

## Decision

Layout (frames, groups, bindings) and module state (per-instance state stores) are stored in separate database tables with separate write paths. Frame moves, resizes, and z-order changes only affect layout tables. Module state changes only affect module state tables.

## Consequences

- A resize cannot invalidate a module's internal state
- Module state survives layout operations including suspension and restoration
- Separate optimistic concurrency tokens for layout vs module state
- Clear ownership boundaries: engine owns layout, module runtime owns state