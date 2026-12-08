# ADR 0002 - In-house canvas engine; rejected tldraw and React Flow

Status: Accepted

## Context

docs/01-vision-market.md §3.3 evaluates engine options. tldraw is rejected because its SDK 4.0 requires a proprietary licence key in production, and its architecture (shapes, ink, camera) is wrong for hosting live interactive applications. React Flow is rejected because its node-graph model with snapping handles is wrong for free-floating resizable windows with containment and z-order. Excalidraw is rejected because it has no persistence model for application state.

## Decision

The canvas engine is built in-house in TypeScript with headless logic, using React bindings in apps/web. The transform/selection/snap layer is approximately 1,200 lines of core IP.

## Consequences

- The engine can evolve without licence restrictions
- Module SDK audience can rely on the same React ecosystem they know
- The tldraw result is load-bearing: every mature canvas SDK is either proprietary or has relicensed
- Building the transform layer is not NIH syndrome but the only way an open-source platform promises to build in three years