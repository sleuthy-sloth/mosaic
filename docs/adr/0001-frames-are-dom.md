# ADR 0001 - Frames are DOM; edges SVG; minimap Canvas2D; no module content in canvas/WebGL

Status: Accepted

## Context

docs/05-architecture.md §2.2 evaluates canvas rendering options and rejects Canvas2D/WebGL because "You would have to re-implement text input, focus, scroll and IME inside the canvas" and "canvas is opaque to AT unless shadowed." docs/05 §2.5 states that frames must be DOM elements to host live, interactive modules with accessibility support. The minimap section (§2.3) notes Canvas2D is chosen only for the decorative minimap which is not interactive.

## Decision

Frames are rendered as real DOM elements positioned via CSS transforms. Edges and guides use an SVG overlay. The minimap uses Canvas2D. No module content is ever drawn into a canvas or WebGL context.

## Consequences

- DOM node count grows with frames, managed via level-of-detail and virtualisation
- Third-party iframes are heavy browsing contexts, managed by suspension and the 12-iframe cap
- Camera is a single CSS transform container; zoom re-rasterises text naturally
- Safari scaling issues only affect host-rendered content, not third-party iframes