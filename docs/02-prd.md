# 02 — Product Requirements

Deliverables 3, 4 and 12: PRD, feature catalog with priorities, and MVP scope with acceptance criteria.

Priority key: **P0** = required for v1.0. **P1** = v1.x. **P2** = long-term platform. Nothing in P1 or P2 may block a P0 task.

---

## 1. Personas

| Persona | Job to be done | Current workaround | What they forgive | What they will not forgive |
|---|---|---|---|---|
| **Ines — the self-hoster** runs 30 containers and a Pi cluster. | "Show me whether anything is on fire, and let me act on it from the same screen." | Homepage + Grafana + a Notion page for runbooks. | Rough edges, if the thing is fast and honest. | Config files she must hand-edit to move a tile; a dashboard that goes blank when one service is down. |
| **Marcus — the project juggler** runs two client projects, a reading list, and a weekly review. | "Put this week's work, the decisions behind it, and what's due in one view I can think in." | Miro for planning, Notion for tasks, a calendar app, bookmarks. | A learning curve, if the first hour pays off. | Losing his layout on export; a canvas that is just sticky notes with no data. |
| **Dana — the household organiser** tracks school, appointments, and a shared shopping list. | "One glanceable board the whole family can read." | A fridge whiteboard and a shared calendar app. | Single-user in v1 (she accepts a shared read-only link). | Anything that asks her to write YAML or understand "ports". |

Mosaic v1.0 is built for Ines and Marcus. Dana is served by templates and read-only sharing; her full need (multi-user) is P1.

---

## 2. Goals and non-goals

### Goals for v1.0
1. A new user reaches a working, useful workspace in under 60 seconds with no configuration.
2. A user can complete a cross-module task (feed article → reading panel → note → task on a project) without leaving the canvas or writing configuration.
3. Modules are live applications with their own state, failure surface and keyboard support.
4. A workspace round-trips through export and import with layout, module instances, configuration and connections intact.
5. Third-party module code can be installed without being able to read other modules' data, the user's session, or the network, except as granted.
6. Runs as a single Docker Compose stack on a Raspberry Pi 5 (8 GB) for a single user with up to 20 modules.

### Non-goals for v1.0
- Real-time multi-user editing, comments, presence, cursors.
- Hosted SaaS, billing, accounts across instances.
- A plugin registry service (static index only, from v1.1).
- Scripting, expressions, flow graphs, conditional logic in bindings.
- Ink, freehand drawing, sticky-note styling, facilitation tools.
- Native mobile apps. The web app is installable as a PWA.
- Financial, medical or family-location modules.
- AI features of any kind.

---

## 3. Requirements

Format: ID, requirement, priority, acceptance reference (AC-* in §7).

### 3.1 Canvas (CAN)

| ID | Requirement | P |
|---|---|---|
| CAN-01 | Effectively unbounded world: positions are stored in world units; the world is clamped to ±1,000,000 units on each axis. | P0 |
| CAN-02 | Pan by drag on empty space (Space+drag, middle-button, two-finger on trackpad, one-finger on touch in Use mode). | P0 |
| CAN-03 | Zoom 10%–400%, anchored at the pointer. Zoom-to-fit, zoom-to-selection, zoom-to-100%. | P0 |
| CAN-04 | Select by click, Shift-click, Cmd/Ctrl-click, marquee; select-all. | P0 |
| CAN-05 | Move and resize frames with 8 handles; snapping to a grid (8 world units default), to frame edges and centres, and to spacing of neighbours. Alt/Option disables snapping for one gesture. | P0 |
| CAN-06 | Groups: a persistent multi-select that moves together and selects together. Groups are flat in v1 (no nested groups). | P0 |
| CAN-07 | Frames as containers ("sections"): a labelled region that contains modules and moves them. | P1 |
| CAN-08 | Layering: bring to front, send to back, forward, backward. | P0 |
| CAN-09 | Lock a frame against move/resize/delete (keeps interaction). | P0 |
| CAN-10 | Multiple canvases per workspace, as tabs. Duplicate, rename, reorder, delete (to trash). | P0 |
| CAN-11 | Undo/redo for all layout, binding and workspace-level commands, 200 steps per canvas, session-scoped. | P0 |
| CAN-12 | Keyboard operation of every canvas action listed in [03 §3.6](03-ux-interaction.md#36-keyboard-map). | P0 |
| CAN-13 | Outline view: a keyboard-operable tree of canvases, frames and entities, with focus-to-canvas. | P0 |
| CAN-14 | Touch: pinch-zoom, pan, tap-select, long-press context menu, and a non-drag alternative for every drag action. | P0 |
| CAN-15 | Minimap, showing frames and viewport, click to navigate. | P1 |
| CAN-16 | Mobile stack layout projection (see [03 §8](03-ux-interaction.md#8-mobile)). | P0 |
| CAN-17 | Rubber-band connection drawing between ports (see BND). | P0 |
| CAN-18 | Edge routing: straight and orthogonal. Edges are drawn only between visible frames or when either is selected. | P0 |

### 3.2 Modules (MOD)

| ID | Requirement | P |
|---|---|---|
| MOD-01 | Every module type declares a manifest: id, version, API version, ports, commands, config schema, state schema version, requested capabilities. | P0 |
| MOD-02 | A module instance has its own config (validated against the config schema), its own state (validated against the state schema), and a frame. | P0 |
| MOD-03 | A module instance is isolated per failure surface: render errors by an error boundary; handler, timer and async errors by host-mediated primitives (`ctx.on`, `ctx.setTimeout`, `ctx.signal`) that wrap dispatch per instance ([06 §3](06-modules-plugins.md#3-the-render-context), [06 §11](06-modules-plugins.md#11-error-isolation)); a crash replaces only that module with an error tile offering retry, reset state, and "view raw state". | P0 |
| MOD-04 | Lifecycle: install, load, instantiate, mount, suspend (offscreen), resume, unload, uninstall. Suspend preserves state. | P0 |
| MOD-05 | A module cannot read another module's state, ever. It reads shared entities (with capability) or port values (only if bound). | P0 |
| MOD-06 | A module can declare a config form, a keyboard map, and a "Send to…" action list (the non-drag alternative). | P0 |
| MOD-07 | Modules declare reduced-motion and colour-scheme support; the host supplies tokens. | P0 |
| MOD-08 | Modules report status (ok, loading, stale, degraded, error) which the host shows on the tile. | P0 |
| MOD-09 | Third-party modules run only in the sandbox (see [08](08-security.md)); their UI is a host-rendered view tree. First-party modules run in-process against the same SDK. | P0 |
| MOD-10 | Module removal leaves instances as "missing module" placeholders preserving config and state; reinstall restores them. | P0 |
| MOD-REQ-CTX | A module that reads ambient context declares which context keys it honours, shows a context chip with a "Stop following" action, and works correctly with no context set ([03 §3.7](03-ux-interaction.md#37-ambient-context-requirement-mod-req-ctx)). | P0 |

### 3.3 Shared data and bindings (DAT, BND)

| ID | Requirement | P |
|---|---|---|
| DAT-01 | Six entity kinds in v1: Project, Task, Event, Note, Article, Source. Each has a versioned JSON Schema. | P0 |
| DAT-02 | Entities are workspace-scoped, have stable IDs, provenance (creating module), and revisions. | P0 |
| DAT-03 | Entity mutations go through the command bus and are validated against the entity schema. | P0 |
| BND-01 | Six value types: EntityRef, EntityList, TimeRange, Date, Text, Number. | P0 |
| BND-02 | Four port kinds: output, input, action, context. | P0 |
| BND-03 | Five connection kinds in v1: `feeds`, `scopes`, `drops-to`, `reveals`, `shares-time`. Their semantics are fixed by the host (see [06 §8.2](06-modules-plugins.md#82-connection-kinds-closed-five-in-v1)). | P0 |
| BND-04 | Bindings are visible as edges, editable in an inspector, removable, and undoable. | P0 |
| BND-05 | Cycles in `feeds` are rejected at connection time. Propagation depth is capped at 8. | P0 |
| BND-06 | Compatibility is checked before a connection is drawn; incompatible ports show a reason, not a silent refusal. | P0 |
| BND-07 | Plugins may declare new *entity kinds* whose fields use the six existing value types (P1). Plugins may not add connection kinds, value types, or port kinds, in any version. | P0 |

### 3.4 Workspace (WS)

| ID | Requirement | P |
|---|---|---|
| WS-01 | Multiple workspaces per user; switch from the workspace menu; each with its own canvases, entities and templates. | P0 |
| WS-02 | Create a workspace from a built-in template, from a file, or empty. | P0 |
| WS-03 | Duplicate a workspace (including module state, optional). | P0 |
| WS-04 | Layout persistence: every commit is durable server-side within 2 seconds, and offline changes sync on reconnect. | P0 |
| WS-05 | Export a workspace as a `.mosaic.json` bundle (structure always, data optional). Import with validation and a dry-run summary. | P0 |
| WS-06 | Responsive layout: each canvas has a mobile stack order, editable on mobile, independent of the spatial layout. | P0 |
| WS-07 | Visibility: private (default), read-only share link, public listing (P1). | P0 (private, link) / P1 (listing) |
| WS-08 | Template gallery: built-in templates, plus a local "save as template". Community gallery P1. | P0 / P1 |
| WS-09 | Workspace version history: last 50 layout revisions per canvas, restorable. | P1 |

### 3.5 Plugins (PLG)

| ID | Requirement | P |
|---|---|---|
| PLG-01 | Install a plugin from a URL to a manifest, from a local `.mosaicplugin` file, or from the static index. | P0 (URL, file) / P1 (index) |
| PLG-02 | Install shows requested capabilities in plain language; the user grants or denies each. Grants are per workspace. | P0 |
| PLG-03 | Plugins are versioned; the workspace pins a version range per instance; updates are user-initiated. | P0 |
| PLG-04 | An integrity hash of the plugin bundle is verified on install and on load. | P0 |
| PLG-05 | Plugins can be disabled without uninstalling, and uninstalled without losing data. | P0 |
| PLG-06 | Developer tooling: a local dev server, a manifest validator, a test harness with a mock host. | P0 (validator, harness) / P1 (dev server) |
| PLG-07 | Signed plugins and a review process for the index. | P1 |

### 3.6 Experience and system (UX, SYS)

| ID | Requirement | P |
|---|---|---|
| UX-01 | First run produces a working template workspace; the user can change any part of it without a tutorial. | P0 |
| UX-02 | Command palette (Cmd/Ctrl-K) exposes every command, including module commands. | P0 |
| UX-03 | Every destructive action is undoable or confirmed. Deletes go to trash for 30 days. | P0 |
| UX-04 | Light, dark, and high-contrast themes; system preference by default. | P0 |
| UX-05 | WCAG 2.2 AA conformance for the host UI and first-party modules. Conformance is evidenced by axe (zero serious/critical) **plus** explicit verification of the criteria axe does not catch — 2.5.7 dragging movements, 2.5.8 target size, 1.4.4 resize, 2.4.11 focus not obscured ([10 §4.1](10-testing-performance.md#41-automated)). | P0 |
| UX-06 | Localisation-ready: all strings externalised; English only in v1.0. | P0 |
| SYS-01 | Single-user auth: local account with password (argon2id); optional OIDC in P1. | P0 |
| SYS-02 | Runs on Docker Compose with PostgreSQL 16. Official ARM64 and AMD64 images. | P0 |
| SYS-03 | Installable PWA with an app shell cached offline. Offline read and write of workspace layout and module state. | P0 |
| SYS-04 | Backups: a documented `pg_dump` procedure, plus per-workspace bundle export. | P0 |
| SYS-05 | Telemetry: none by default. Crash reports are opt-in and local-first. | P0 |

---

## 4. First-party module set

| Module | Entities | Ports | Data source | Priority |
|---|---|---|---|---|
| Calendar (month, week, agenda) | Event | out: Date, TimeRange, EntityRef<Event>; in: TimeRange (scope); action: drops-to Event | Local events; ICS file import; ICS subscription via proxy | P0 |
| Tasks (list, board) | Task | out: EntityRef<Task>; in: EntityRef<Project>; action: accept Task | Local | P0 |
| Notes (Markdown) | Note | out: EntityRef<Note>; in: EntityRef<Project>, EntityRef<Article> | Local | P0 |
| Feed reader (list) | Article, Source | out: EntityRef<Article> | RSS/Atom via server-side fetch | P0 |
| Reading panel | Article | in: EntityRef<Article> | Cached article body from feed | P0 |
| Project hub | Project | out: EntityRef<Project>; in: EntityRef<Project>; action: accept Task, Note, Event | Local | P0 |
| Weather | none | out: Date (selected day), Text | Open-Meteo via proxy (no key required; check their current terms before public release) | P0 |
| Server status | Source | out: EntityRef<Source> | HTTP and TCP checks run by the server, not the browser | P0 |
| Chart (line, bar) | none | in: EntityList; in: TimeRange (x-axis window, enables `shares-time`) | Bound entities or CSV/JSON file in module storage | P0 |
| Bookmarks / links | Source | out: EntityRef | Local | P1 |
| Media controls | none | action | Home Assistant REST via proxy | P1 |
| Book / media tracker | Source | — | Local | P1 |
| Financial summary | — | — | Deferred. Requires a dedicated security review (see [08 §9](08-security.md#9-the-financial-and-credential-module-problem)) | P2 |
| Family schedule (multi-user) | Event | — | Requires multi-user (P2) | P2 |

**Nine** data modules are P0: Calendar, Tasks, Notes, Feed reader, Reading panel, Project hub, Weather, Server status, Chart. A tenth non-data module, the **Start here card**, ships in the first-run template and can be removed.

The set is chosen for three reasons: each one either owns an entity kind or proves a distinct connection kind, so nine modules exercise the whole architecture; the Home lab and Reading templates need them; and every one is useful on day one without an account anywhere. Modules that need credentials to a third-party account (media controls, Home Assistant) are deliberately P1, because a first release should make the owner connect nothing.

---

## 5. Feature priority summary

| Area | P0 (v1.0) | P1 (v1.x) | P2 (platform) |
|---|---|---|---|
| Canvas | pan/zoom, select, move/resize, snap, groups, layering, lock, tabs, undo, keyboard, touch, outline, stack projection | frames, minimap, version history per canvas | nested frames, presentation mode |
| Modules | lifecycle, isolation, config, status, 9 first-party modules | 5 more first-party modules, module dev server | server-side module state sync, offline module caching policy per module |
| Bindings | 6 value types, 4 port kinds, 5 connection kinds, inspector, cycles | plugin-declared entity kinds (fields from existing value types) | user-defined value subtypes |
| Workspaces | create, duplicate, bundle import/export, layout persistence, mobile order, private + link share | template gallery (community), public listing | multi-user, roles, comments |
| Plugins | URL and file install, grants, pin/update, integrity, disable/uninstall, validator, test harness | static index, signing, dev server | hosted registry, reviews, paid modules |
| Platform | single user, Docker, PWA, offline, backup docs | OIDC, Postgres-backed job runner | hosted tier, multi-user, agent surface |

Effort is estimated in the roadmap ([09](09-roadmap.md)), not here.

---

## 6. Success metrics

Measured on the first-party reference workspace and on instrumented dogfood use (local, opt-in). Targets for v1.0 release:

| Metric | Target | How measured |
|---|---|---|
| Time from first load to usable template | ≤ 60 s, p75, on a fresh install | Usability sessions, n ≥ 8 |
| Cross-module task completion (feed → reading → note → project) | ≤ 30 s median; 4/4 consecutive completions by ≥ 6 of 8 testers | Moderated usability test, Milestone 2 gate |
| Workspace round-trip fidelity | 100% of layout, instances, config and bindings preserved | Automated round-trip test on 20 fixture workspaces |
| Crash-free sessions | ≥ 99.5% | Opt-in local crash log, dogfood |
| Module error isolation | 0 cases where one module's crash blanks the canvas in the test suite | Chaos tests ([10](10-testing-performance.md)) |
| Self-host install success | ≥ 90% of testers install from README in < 15 min | Usability with 5 self-hosters |

Metrics that are **not** targets: daily active users, time-in-app, number of modules installed. Optimising these would reproduce the category's failure modes (see [01 §5](01-vision-market.md#5-attacking-the-concept)).

---

## 7. MVP scope and acceptance criteria

The MVP is v1.0. Acceptance criteria are written so an AI agent or tester can verify them without interpretation.

| ID | Criterion | Verification |
|---|---|---|
| AC-01 | A fresh Docker Compose install, followed by account creation, shows the "Start here" template canvas with at least 5 live modules within 60 s on reference hardware (4-core x86, 8 GB). | Scripted E2E timing + manual test |
| AC-02 | With 100 frames on a canvas, pan and zoom hold ≥ 55 fps at the 75th percentile on reference hardware; drag of a selected frame holds ≥ 55 fps. | Performance test ([10 §5](10-testing-performance.md#5-performance-budgets)) |
| AC-03 | Moving, resizing, grouping, layering, locking, duplicating, and deleting each have a keyboard path and are undoable with Cmd/Ctrl-Z, within 200 steps. | E2E + undo property tests |
| AC-04 | Undo after any sequence of layout commands restores the exact prior document (deep-equal) at every step. | Property-based test with a state-driven generator ([10 §9](10-testing-performance.md#9-undo-and-redo-tests)) |
| AC-05 | Reloading the page after a committed change shows that change. Killing the server mid-session queues changes locally and syncs them on restart with no loss. | Persistence and chaos tests |
| AC-06 | Export then import into a fresh instance yields a workspace whose canvas, frames, instances, configs and bindings are structurally identical; data is identical when included. | Round-trip test, 20 fixtures |
| AC-07 | A module that throws during render, in an event handler, or in a timer is isolated: other modules keep working; the failed module shows the error state with retry. Isolation of handler and timer failures is enforced by the SDK's host-mediated primitives; a module using bare globals is a lint error ([06 §11](06-modules-plugins.md#11-error-isolation)). | Fault-injection test through the SDK primitives ([10 §7](10-testing-performance.md#7-module-isolation-tests)) |
| AC-08 | A third-party fixture plugin without the `entities.read:Task` capability gets an error, not data, when it tries to read tasks; it cannot read `document.cookie`, the parent DOM, or `fetch` to an arbitrary host. | Security test suite ([10 §3](10-testing-performance.md#3-security-tests)) |
| AC-09 | A binding `feeds` from Feed reader article to Reading panel updates the panel within 100 ms of selection, and the binding is removable with one undo. | E2E |
| AC-10 | Every interactive element in the host and first-party modules passes axe-core with zero serious or critical violations, and every canvas action is reachable by keyboard. WCAG 2.2 criteria axe cannot catch are verified explicitly ([10 §4.1](10-testing-performance.md#41-automated)). | axe + keyboard E2E + named manual checks |
| AC-11 | Installing a plugin whose manifest requests a capability the user denies results in a module that loads with that capability absent and reports which feature is unavailable. | Integration test |
| AC-12 | Mobile (≤ 600 px): every first-party module is usable; the stack order can be changed; "Send to…" moves an entity to a module without drag. | E2E at phone viewport |

**Mobile performance is stated, not assumed:** v1.0 verifies that every first-party module is *usable* at the phone viewport (AC-12) but publishes no mobile frame-rate budget; the 55 fps targets are desktop reference hardware only. A coarse mobile budget (pan ≥ 30 fps on the 2022-era reference phone, 4× throttled emulation) is measured at M4 and published as a trend, with a real budget a candidate for 1.1.

### MVP explicitly excludes
Multi-user, public listing, community template gallery, minimap, frames/sections, plugin signing, plugin index, OIDC, financial modules, server-side module state. Any of these being requested mid-build is a roadmap change, logged as a decision in [12](12-risks-decisions.md).

---

## 8. Assumptions

1. Reference hardware is a 2021-era 4-core laptop and a Raspberry Pi 5 (8 GB) for the server only.
2. Users self-host. A hosted instance is not required for v1.0 to be useful.
3. Module authors will exist after v1.0 only if the SDK is documented and the first-party modules are readable examples. This is treated as a P0 deliverable, not a marketing task.
4. Weather and feed data are obtained server-side to avoid CORS and key exposure. Their upstream terms must be checked before public release.
5. English only in v1.0.
