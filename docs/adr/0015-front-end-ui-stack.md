# ADR 0015 - Front-end UI stack: React 19, Tailwind v4, Radix UI, Lucide, Geist

Status: Accepted

## Context

docs/05-architecture.md §1 table shows: "UI framework: React 19", "Styling: Tailwind CSS v4", "Primitives: Radix UI (MIT)". docs/04-design-system.md §1.3 lists: "Lucide (ISC), Geist + Geist Mono (SIL OFL)". docs/05 §1 notes Geist OFL re-check is tracked as UD-02/R-10; Inter (OFL) is the fallback.

## Decision

The front-end UI stack uses React 19 (MIT), Tailwind CSS v4 (MIT), Radix UI (MIT), Lucide Icons (ISC), and Geist / Geist Mono fonts (SIL OFL only; OFL status re-checked before first public release per docs/04 §1.3, UD-02/R-10). Inter (OFL) is available as a fallback.

## Consequences

- React 19 provides the component model and hooks ecosystem
- Tailwind v4 with `@theme` directive maps cleanly onto design tokens
- Radix UI provides accessible primitives for menus, dialogs, tabs, tooltips, popovers
- Lucide provides consistent iconography
- Geist provides a clean, modern aesthetic; OFL ensures redistribution freedom
- No CSS-in-JS or runtime styling solutions; styling is build-time via Tailwind