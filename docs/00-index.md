# 00 — Mosaic Index: what the project is and which document governs which area

**Status:** Draft v1.0 · **Scope:** pre-code architecture and design · **Date:** December 2026
**Purpose:** the reference document set for a 16–24 week build carried out by AI coding agents and human developers. This is not a pitch. It contains the contracts, schemas, budgets, and decisions an implementer needs, plus the places where the concept is weak.

---

## How to read this set

| Doc | Covers | Requested deliverable |
|---|---|---|
| [01-vision-market.md](01-vision-market.md) | Vision, positioning, competitor analysis with sources, and an honest attack on the concept | 1, 2 |
| [02-prd.md](02-prd.md) | Personas, requirements with IDs, feature catalog and priorities, MVP scope, acceptance criteria | 3, 4, 12 |
| [03-ux-interaction.md](03-ux-interaction.md) | Interaction model (canvas, bindings, ambient context), screen-by-screen spec, states, mobile, accessibility | 5, 6 |
| [04-design-system.md](04-design-system.md) | Visual identity, tokens, typography, motion, module chrome, theming | 5 (visual) |
| [05-architecture.md](05-architecture.md) | Stack decision with tradeoffs, canvas rendering decision, engine internals, state, undo, offline, repo layout | 7 |
| [06-modules-plugins.md](06-modules-plugins.md) | Module contract, lifecycle, ports, connections, runtime boundary, plugin manifest, versioning and migration | 8 |
| [07-data-api.md](07-data-api.md) | Full PostgreSQL schema, state isolation, export bundle format, REST + WebSocket API | 9, 10 |
| [08-security.md](08-security.md) | Threat model, trust tiers, sandbox specification, capability broker, resource limits, supply chain | 11 |
| [09-roadmap.md](09-roadmap.md) | 22-week plan, milestones, dependencies, parallel lanes, exit criteria per milestone | 13 |
| [10-testing-performance.md](10-testing-performance.md) | Test pyramid, isolation and security tests, performance budgets and benchmarks | 14 |
| [11-deployment-opensource.md](11-deployment-opensource.md) | Docker/Coolify deployment, licensing, repo structure, registry strategy, governance | 15, 16 |
| [12-risks-decisions.md](12-risks-decisions.md) | Risk register, kill criteria, unresolved decisions with owners and deadlines | 17 |
| [../AGENTS.md](../AGENTS.md) | Working rules for AI coding agents on this repository | — |

Read 00, 01 and 12 first if you are deciding *whether and what* to build. Read 05, 06, 07, 08 before writing code. 03 and 04 are binding for anyone touching UI.

---

## What Mosaic is, in one paragraph

Mosaic is a self-hostable workspace platform where the workspace is a canvas of **live, interactive modules** — a calendar, a task board, a home-server monitor, an RSS reader, a chart — that share one data space and can be bound to one another through a small closed vocabulary of typed connections. It is not a dashboard (grid-locked, passive, configuration-by-YAML) and it is not a whiteboard (free-form, static, ink). The bet is that the gap between those two categories — live data *and* free spatial arrangement, with modules that actually interoperate — is real, unfilled, and defensible by being open source with a documented, portable workspace format.

---

## The twelve decisions this blueprint makes

Everything else follows from these. Each is argued in the linked doc; each is reversible only at a stated cost.

| # | Decision | Rationale | Cost if reversed |
|---|---|---|---|
| D1 | **Modules are DOM/HTML. The canvas is a transformed layer, not a renderer.** No WebGL/Canvas2D for module content. | Modules must be real apps: focus, IME, selection, accessibility, video, third-party iframes. Canvas rendering cannot host them. | Fundamental rewrite of the engine. |
| D2 | **Hybrid render, single transform.** One `translate3d + scale` container for content; a sibling SVG layer for edges, marquee, guides; Canvas2D only for the minimap. | Keeps one coordinate system, no per-layer drift, no per-frame React work. | Moderate — layers can be reworked. |
| D3 | **Interop has three layers, and explicit wires are the *last* one.** (1) shared workspace entities and queries, (2) ambient context (selection, time window, active project), (3) typed port bindings. | Wires-first produces spaghetti and visual-programming creep. Most real interop needs zero wires. | Low — additive. |
| D4 | **The connection vocabulary is closed in v1** (6 value types, 4 port kinds) and **extended only by plugins declaring new *types*, never new *grammar***. | This is the line between "a workspace" and "a visual programming tool". | Low. |
| D5 | **Third-party modules run in a cross-origin iframe with a postMessage RPC and a capability broker. First-party modules run in-process against the same interface.** | Only model that is safe today and shippable today. WASM is a 2027 question. | Low — the boundary is the interface, not the runtime. |
| D6 | **One command surface.** Every state change is a typed `Command` — used by the UI, keyboard, undo, the API, plugins, and (later) an LLM. | One surface to secure, validate, log, undo, and expose. Prevents four parallel mutation paths. | High — touches every subsystem. |
| D7 | **Layout and module state are stored separately.** Layout is one document per canvas (versioned, commit-like). Module state is one row per instance (independently written, debounced). | Two users moving tiles must not conflict with one user writing a note. | Moderate. |
| D8 | **Local-first single-user before collaboration.** Offline reads and writes via IndexedDB; multi-user is explicitly out of the MVP. | Collaboration multiplies every hard problem by four. | Low — doc is structured CRDT-ready. |
| D9 | **No plugin registry at launch.** Install from URL, file, or git. A static, in-repo, PR-reviewed index from v1.1. A hosted registry is a v2 project. | Registries die of supply problems, not demand problems. Ship 10 excellent modules first. | None — the manifest is versioned from day one. |
| D10 | **AGPL-3.0 for the app, Apache-2.0 for the SDK, protocol and format.** | The format and SDK must be unencumbered for module authors; the app must not become a closed hosted product without contribution. | Legal only, before first release. |
| D11 | **Mobile is a second layout mode of the same document** — a flow/stack projection, not a pannable canvas, not a separate app. | Infinite canvases are hostile on a phone; a separate app doubles the surface. | Low — it is a projection function. |
| D12 | **An accessible outline view is a first-class feature, not an afterthought.** Every canvas has a structural, keyboard-operable equivalent. | A 2D canvas is fundamentally inaccessible; retrofitting is impossible. | High if deferred past v1. |

---

## Where this plan says "no"

Recorded here so it is not re-litigated every sprint:

- **No arbitrary scripting in modules** for v1. Modules declare ports and commands; they do not run user-authored logic.
- **No visual programming.** No condition nodes, no loops, no expressions beyond a single restricted projection filter in a binding.
- **No auto-generated dashboards / "AI builds your workspace"** before the manual editor is excellent.
- **No multi-user real-time editing** in the MVP (share links and read-only publication are in).
- **No mobile editing of canvas geometry** in v1 (view, module interaction, and reordering of the mobile stack are in).
- **No marketplace, ratings, revenue share, or paid modules** before 1.0.
- **No server-side module rendering** — a module is a client application; the server stores and serves.

---

## Confidence

| Area | Confidence | Why |
|---|---|---|
| Canvas engine approach (D1–D3) | High | The mechanism is well-understood; the risk is execution, not design. |
| Module/plugin contract | High | Modeled on proven host/guest patterns (VS Code, Figma plugins, Home Assistant cards). |
| Data model | High | Conventional relational + JSONB; no exotic requirements. |
| Security model | Medium-high | The iframe+broker model is sound; *review process at scale* is unproven for a project this size. |
| Product-market fit | **Medium-low** | See [01 §5](01-vision-market.md#5-attacking-the-concept). The canvas-as-workspace premise is the weakest link and is tested explicitly in Milestone 2. |
| Plugin ecosystem viability | **Low** | Every ecosystem's binding constraint is supply. Assumed, not proven. |

---

## Related one-pagers to write before Milestone 1

Not in this set, deliberately deferred: the brand naming/domain check, the self-host install one-pager (a single `docker compose up` with copy-paste output), and the template authoring guide. All three are launch artefacts, not architecture.
