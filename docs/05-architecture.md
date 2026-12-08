# 05 — Technical Architecture

Deliverable 7: canvas architecture, plus the stack evaluation requested in §5 of the brief. Module and plugin contracts are in [06](06-modules-plugins.md); data and API in [07](07-data-api.md); security in [08](08-security.md).

---

## 1. Summary of decisions

| Concern | Choice | Alternatives rejected (short reason) |
|---|---|---|
| Language | TypeScript 5.x, `strict`, `noUncheckedIndexedAccess` | JavaScript (no contracts); Rust/Go for the frontend (no benefit; the ecosystem is in TS) |
| UI framework | React 19 | Svelte (smaller ecosystem for module hosting; no advantage here); Solid (fine-grained reactivity is attractive for canvases, but React is what contributors know and what the module SDK audience knows) |
| Build | Vite | Next.js (SSR is irrelevant to an authenticated single-user app); webpack (slower, no advantage) |
| Styling | Tailwind CSS v4 over generated design tokens | CSS-in-JS (runtime cost on a canvas; poor for sandbox theming); plain CSS modules (fine, but Tailwind's `@theme` maps cleanly onto tokens) |
| Primitives | Radix UI (MIT): menus, dialogs, tabs, tooltips, popovers | Headless UI (smaller set); building from scratch (accessibility cost) |
| Canvas engine | **In-house**, headless TypeScript, React bindings in `apps/web` | tldraw (proprietary licence; see [01 §3.3](01-vision-market.md#33-the-engine-layer-build-vs-buy)); React Flow (node-graph model, wrong for free-floating frames); Excalidraw (drawing surface) |
| Edge rendering | SVG overlay | Canvas2D (no hit-testing, no a11y); DOM (too many nodes for an edge); WebGL (overkill) |
| Motion | CSS transitions and the Web Animations API; no animation library by default | Framer Motion / Motion (adds weight; only consider for the layout-projection animation if the CSS version is insufficient) |
| Client state | Zustand (MIT), with slices and a command bus | Redux Toolkit (more ceremony; no benefit for a single-user local-first store); Jotai (atom model fights the normalised document); MobX (valid; team familiarity lower) |
| Validation | Zod v4 in `packages/schema`, shared client and server | JSON Schema-only (good for module config, which uses it, but not for internal types); io-ts (less active) |
| Local storage | IndexedDB via Dexie (Apache-2.0) | raw IndexedDB (verbose); localStorage (size, no transactions); OPFS (promising, not needed yet) |
| PWA | vite-plugin-pwa (Workbox underneath) | Hand-rolled service worker (time sink) |
| Backend runtime | Node.js 22 LTS | Bun (fine; ecosystem and Docker story less proven for self-hosters today); Deno (fine; smaller ops ecosystem) |
| Backend framework | Fastify | Express (dated defaults); Hono (good, but Fastify's schema-first plugin model and performance suit a long-lived server with WebSocket and proxy routes); NestJS (too heavy for one service) |
| Database | PostgreSQL 16 | SQLite (excellent for single user; rejected because the hosted v2 tier needs Postgres semantics, and running two databases doubles test burden). See §6.3 for the self-host consequence. |
| ORM / SQL | Drizzle ORM (Apache-2.0) with hand-written SQL migrations reviewed in PRs | Prisma (heavier runtime, migration model less controllable); Kysely (fine; Drizzle's schema-in-TS keeps types and migrations together) |
| Realtime | WebSocket, single change-feed channel per user | Server-Sent Events (fine for one-way; sync needs client writes, so the outbox posts over HTTP and the feed streams back over SSE is an acceptable alternative); Socket.IO (unneeded abstraction) |
| Auth | Local accounts: argon2id password hashes, server-side sessions in Postgres, `HttpOnly; Secure; SameSite=Lax` cookies, CSRF token on mutating routes | Auth SaaS (conflicts with self-host); JWT in localStorage (rejected) |
| Module sandbox | Cross-origin `iframe sandbox`, postMessage RPC, capability broker | Web Workers (no DOM, so no UI for modules); Shadow DOM (no isolation from host JS); WebAssembly-only plugins (deferred; see [06 §12](06-modules-plugins.md#12-what-is-deliberately-not-in-v1)) |
| Testing | Vitest (unit), fast-check (property), Playwright (E2E, visual, a11y via axe-core) | Jest (slower with ESM); Cypress (fine; Playwright's multi-origin and iframe handling is better for this use) |
| Packaging | pnpm workspaces; TypeScript project references | Turborepo/Nx (valid later; not needed for a repo this size in v1) |
| Container | Single image (Node 22 slim, multi-arch) serving API and built web app; Postgres 16 official image; Compose | See [11](11-deployment-opensource.md) |
| Observability | Structured JSON logs (pino, which Fastify uses), `/healthz`, optional OpenTelemetry export | Hosted APM (conflicts with self-host and privacy) |

Each library above must appear in an ADR before it lands ([AGENTS.md](../AGENTS.md)). The ADR list in §11 covers the architectural decisions; ADR-0015 (front-end UI stack), ADR-0016 (client state, storage and validation) and ADR-0017 (test stack) cover the libraries, so the dependency gate is satisfiable on day one. Licences are recorded in [11 §3](11-deployment-opensource.md#3-licence-strategy).

---

## 2. Canvas rendering: the critical decision

The brief asks whether the canvas should use DOM, SVG, Canvas rendering, or a hybrid. The answer depends on what a "frame" is. Here a frame is not a shape. It is a **running application**: it has focus, text selection, IME composition, keyboard handling, video, scroll containers, `<iframe>`s and accessibility tree nodes. That settles most of the question.

### 2.1 Options evaluated

| Approach | Hosts live modules? | Accessible? | Performance at 100 frames | Performance at 1,000 frames | Verdict |
|---|---|---|---|---|---|
| **Canvas2D / WebGL only** (draw everything) | No. You would have to re-implement text input, focus, scroll and IME inside the canvas. | No (canvas is opaque to AT unless shadowed) | Excellent | Excellent | **Rejected.** Disqualifies the core premise. |
| **SVG for everything** (`foreignObject` for content) | Partly. `foreignObject` works, but has known issues: scroll containers, text selection, iframes and some browser-specific layout bugs; re-rasterisation at zoom is costly. | Partly | Good until a few hundred `foreignObject`s | Poor | **Rejected** for module bodies. Acceptable for edges and overlays. |
| **DOM with CSS transform on a world layer** | Yes; each frame is a real DOM subtree | Yes | Good, with virtualisation and LOD | Good with unmounting offscreen frames | **Chosen** for frames |
| **DOM + SVG overlay** (hybrid) | Yes | Yes for frames; edges need `aria` labels in the inspector | Good | Good | **Chosen** for edges and guides |
| **Canvas2D minimap** | No (not interactive) | Not needed; the minimap is decorative with a textual equivalent (Outline) | Good | Good | **Chosen** for the minimap only (P1) |

### 2.2 The decision, stated plainly

**Frames are DOM. Edges and guides are SVG. The minimap is Canvas2D. No module content is ever drawn into a canvas or a WebGL context.** The camera is a single CSS transform on one container; frames are positioned inside it with `transform: translate3d(x, y, 0)`. Zoom is the container's `scale`, so text re-rasterises at each zoom level without a separate pipeline.

### 2.3 The known costs of this choice, and how they are managed

| Cost | Mitigation | Owner |
|---|---|---|
| DOM node count grows with frames × module complexity | Level-of-detail: below 60% zoom modules render summaries; below 25% they are not mounted (see [03 §2.5](03-ux-interaction.md#25-zoom-levels-and-level-of-detail)). Offscreen frames are unmounted with state kept in the store. | Engine |
| Third-party iframes are heavy (each is a separate browsing context) | Offscreen iframe modules are **suspended**: the iframe is removed and state is kept by the host. On return to viewport the iframe is recreated and receives `resume` with state. Maximum 12 live iframes per canvas; the 13th visible one shows a "Pause to load" placeholder. Third-party iframes are headless and never painted ([08 §4.3](08-security.md#43-the-iframe)). | Module runtime |
| Compositing cost of many transformed layers | Use `will-change: transform` only on the world layer and the frame being dragged. Avoid per-frame `box-shadow` animation. Frames with `contain: layout paint style` to limit reflow scope. | Engine |
| Layout thrash when reading sizes during drag | Positions during a gesture are written imperatively to a `style` property through refs. React does not re-render for pointer moves. The store commits on pointerup (or on a throttled 100 ms during long gestures for live binding updates). | Engine |
| Text rendering at very high zoom (400%) is blurry | Accept: browsers re-rasterise `transform: scale` text on change. Test on Chrome, Safari, Firefox. | Engine |
| Browser differences in `scale` for host-rendered content | The camera transform applies only to host-rendered DOM (frames, chrome, first-party module UI). Third-party module UI is rendered by the host from the view tree and their iframes are zero-size and never scaled, so the historical Safari scaled-iframe problem does not apply to them. Safari testing focuses on text and scroll containers under scale. | Engine + risk R-07 (now limited to host-rendered content) |

### 2.4 Why not a canvas-only "infinite" editor like tldraw

tldraw is the best open example of the other approach: shapes drawn in a canvas-like pipeline with HTML overlays for text. It is an excellent *drawing* engine. Mosaic needs frames whose contents are interactive applications, which is the case tldraw's architecture is least suited to. Licence is a separate, decisive problem ([01 §3.3](01-vision-market.md#33-the-engine-layer-build-vs-buy)).

### 2.5 Hybrid decision matrix (for ADR)

| Criterion (weight) | DOM + SVG (chosen) | Canvas2D | SVG-only | WebGL |
|---|---|---|---|---|
| Interactive modules (5) | 5 | 1 | 3 | 1 |
| Accessibility (5) | 4 (with Outline) | 1 | 3 | 1 |
| Perf at 100 frames (3) | 4 | 5 | 3 | 5 |
| Perf at 1,000 frames (2) | 3 (with unmounting and LOD) | 5 | 2 | 5 |
| Implementation cost (3) | 4 | 3 | 3 | 1 |
| Ecosystem fit (2) | 5 | 3 | 3 | 1 |
| **Weighted** | **≈ 4.3** | ≈ 2.8 | ≈ 2.9 | ≈ 2.2 |

The weights deliberately prioritise module interactivity. If the product were a drawing tool, the result would reverse.

---

## 3. Engine architecture

The engine is a headless TypeScript package (`packages/engine`) with no React dependency. `apps/web` binds it to React.

### 3.1 Coordinate systems
- **World space:** the canonical units for all positions and sizes. Integers, snapped to 1 unit (or to 8 when grid snapping is on). Range ±1,000,000.
- **Screen space:** CSS pixels relative to the canvas viewport element.
- **Camera:** `{ x, y, zoom }` where `screen = (world − camera.xy) × zoom`. Zoom in [0.1, 4].
- The world layer's CSS is `transform: translate3d(${-cx*z}px, ${-cy*z}px, 0) scale(${z})` with `transform-origin: 0 0`. Frames are children positioned with `left: 0; top: 0; transform: translate3d(x, y, 0); width; height` in world units.

### 3.2 Document model (in engine)
The engine owns a normalised document:

```
Document {
  canvases: Record<CanvasId, Canvas>        // ordered list of ids
  frames:   Record<FrameId, Frame>          // per canvas membership via canvasId
  groups:   Record<GroupId, Group>
  bindings: Record<BindingId, Binding>
  instances: Record<InstanceId, ModuleInstanceRef> // config refs; state lives in module store
  revision: number                          // monotonic per canvas document
}
Frame { id, canvasId, instanceId, x, y, w, h, z, locked, groupId?, mobileOrder }
```

Frames carry geometry; instances carry module identity and config. Geometry changes never touch config and vice versa (so a resize cannot invalidate a module's state).

### 3.3 Spatial index
Frames are indexed in a uniform grid (cell 512 world units, hash by cell). Used for: viewport culling (which frames to mount), hit-testing (topmost frame under pointer, z-ordered), snap candidates (nearby edges), and marquee selection. Rebuilt incrementally on commit. For ≤ 1,000 frames this is a few hundred lines and no dependency; an R-tree library is an option if profiling says so.

### 3.4 Interaction state machine
A single machine per canvas with explicit states:

`idle` → `pressing` → `panning | marquee | dragging-frames | resizing | linking | gesture-zoom`

- Pointer events are unified across mouse, pen, and touch. Two active pointers → `gesture-zoom` (pinch) with centre pan.
- Keyboard commands enter the same machine through actions (`nudge`, `enter-use`), so keyboard and pointer produce identical commands.
- Each transition declares the commands it emits on commit. Cancellation (Esc, pointercancel, blur) restores the pre-gesture geometry from the snapshot taken at `pressing`.
- The machine is fully unit-testable without a DOM: feed it events, assert on commands.

### 3.5 Snap solver
Input: proposed rectangle, candidate set (from spatial index within a 6 px screen radius at current zoom), grid. Output: adjusted rectangle and guides. Pure function. Tested with property tests (idempotence; no output farther than the threshold from input; Alt bypass returns input unchanged).

### 3.6 Layering and z-order
Each frame has an integer `z` unique within its canvas. Bring-to-front assigns `max+1` and, if the number exceeds 2^31 − 1 after many operations, renumbers the canvas. Groups share a z-band, which keeps members contiguous.

### 3.7 Performance rules for engine code
1. No React state updates during pointer moves.
2. No layout reads (`getBoundingClientRect`, `offsetWidth`) during a gesture; geometry comes from the document and the camera.
3. Event handlers are attached once to the viewport; hit-testing is done in code, not with per-frame DOM listeners.
4. Batch DOM writes in `requestAnimationFrame`; one flush per frame.
5. Module mount and unmount happen outside gestures (deferred until pointerup or 100 ms idle).

---

## 4. State management

### 4.1 Slices

| Slice | Contents | Persisted |
|---|---|---|
| `document` | Canvases, frames, groups, bindings, instance refs (engine document) | Yes, server + IndexedDB |
| `ui` | Mode (Use/Edit), selection, focus, open sheets, palette state, session-only ambient overrides | No |
| `context` | Ambient selection, time window, active project | No — derived from context-port emissions; a user override (e.g. "Set active project" from the palette) lives in `ui` for the session |
| `runtime` | Per-instance status (ok/loading/stale/error), mount state | No |
| `sync` | Outbox, revision cursor, connection status, conflicts | Outbox: yes |
| `history` | Undo and redo stacks (session-scoped) | No |

Entities (projects, tasks, events, notes, articles, sources) live in an `entities` store, persisted in IndexedDB and on the server, separate from `document`. Module state lives in per-instance stores owned by the module runtime (§5.3).

### 4.2 The command bus (D6)

Every change — from a pointer gesture, a keyboard shortcut, a menu, the palette, a module, an import, the API, or a future agent — is a **Command**:

```
Command = {
  id: uuid,
  type: string,
  workspaceId,
  payload: unknown,
  origin: { kind: 'user' | 'module' | 'api' | 'import', instanceId?: string },
  at: iso
}
```

`instanceId` is attached by the server from the authenticated session for module-originated commands; a client cannot supply or change it (see [07 §5](07-data-api.md#5-state-isolation-in-storage)).

Pipeline for every command:
1. **Validate** against the command's Zod schema (`packages/schema`). Invalid commands are rejected with a typed error; nothing partial is applied.
2. **Authorise:** host commands check the user's role; module commands check the module's capabilities against the session-derived instance.
3. **Apply:** a pure reducer computes the next state and the **inverse command**.
4. **Record:** the command and its inverse are pushed to the undo history (for undoable commands), and the command is appended to the outbox (for persisted commands).
5. **Notify:** subscribers (engine, React bindings, module runtime) receive the change via a store subscription.

Consequences: a single mutation surface to test and secure; undo is generic; the API and the UI cannot diverge; the outbox is a log of intent, not of state diffs.

### 4.3 Undo and redo

| Question | Decision |
|---|---|
| Granularity | Per command. Gestures are coalesced into one command on commit (a drag is one undo step; a 500 ms config edit is one step). |
| Depth | 200 steps per canvas. Older steps are discarded silently. |
| Scope | Document commands (layout, groups, bindings, instance add/remove/config) and entity commands made through the UI. |
| Module state | Modules declare whether a state command is reversible. Reversible module commands carry an inverse; non-reversible ones (e.g. "fetch latest") are not undoable and say so in the palette. |
| Text inside modules | Uses the module's own undo (e.g. the editor's), not the global stack. The global shortcut yields to the focused text field. |
| Persistence | Session-scoped. Undo history is not stored across reloads in v1 (ADR-0012 records the reason: stale inverses after another device's changes are a correctness hazard). |
| Remote changes | Remote commands do not enter the local stack. If a local undo would touch a record changed remotely, the undo is refused with "This changed on another device" and offered as a redo-free no-op. |

Testing: a property test generates random command sequences over the document, applies them, then undoes each step and asserts the document is deep-equal to the prior state at every step (AC-04).

---

## 5. Module runtime (summary)

Detailed in [06](06-modules-plugins.md). Architecture-relevant points:

### 5.1 Two execution classes
- **First-party** (`packages/modules/*`): in-process React components implementing the same SDK interface. They receive the same context object and may not import host internals (enforced by an ESLint boundary rule and by the package exports map). Because they ship in the same bundle, they may use `packages/ui`.
- **Third-party**: each in a cross-origin sandboxed iframe on the sandbox origin, speaking RPC to the host. Their UI is described as a **view tree** of host-known components ([06 §9](06-modules-plugins.md#9-sandbox-protocol-third-party-modules)) and rendered by the host; they never import `packages/ui` and never emit markup.

### 5.2 Why first-party is in-process
Running first-party modules in iframes would make the best modules the hardest to write and would double the memory cost of the default workspace. The trust difference is acknowledged: first-party code is reviewed and ships in the same bundle, so it is trusted as the host is trusted. The SDK boundary is still enforced. The interface is the view tree; a first-party module that returns React elements directly uses a host-only extension and is therefore **not portable** to the sandbox. CI runs the view-tree subset of the first-party suite in both runtimes, and modules that stay inside the subset are marked portable.

### 5.3 Module state store
Each instance has a state store created by the runtime, keyed by instance ID, with: `get`, `set` (validated against the module's state schema), `subscribe`, and a version field. Stores live in the host (in memory and IndexedDB), not in the module's iframe, so they survive suspension and reload. This is what makes "suspend preserves state" true for third-party modules.

---

## 6. Persistence and sync

### 6.1 Model
- **Server** is the source of truth for committed state. Every committed command gets a monotonically increasing `seq` per workspace.
- **Client** holds a full local copy of the workspace (IndexedDB) and an **outbox** of unacknowledged commands.
- **Sync** is the usual pull-push loop: client pushes its outbox in order; server validates, applies, returns `seq` per command; client drops acknowledged commands and applies server commands it has not seen, ordered by `seq`.

### 6.2 Conflicts
Single-user, multi-device is the MVP case. Conflicts are rare and resolved simply:

| Record | Rule |
|---|---|
| Layout (frames, groups, bindings) per canvas | Optimistic concurrency with `revision`. Per-frame geometry edits and per-field config edits on different records are rebased by the server and do not conflict. Anything whose inverse would no longer apply (group/ungroup, bring-to-front renumbering, delete) conflicts and returns `409 stale_revision`. |
| Module config | Last writer wins at field level, with the revision stored. |
| Module state | Last writer wins per instance, with a `stateVersion` check; a stale write from an older device is stored as a "conflict copy" in the module's trash, recoverable. |
| Entities | Last writer wins per entity, with revision; deleted-versus-edited resolves to "keep the edit" and notifies. |

The protocol is CRDT-compatible in shape (commands are keyed by stable IDs; no positional array indices in the sync payload; per-record revisions), which keeps multi-user (P2) additive. The MVP does **not** implement CRDTs. Introducing them for single-user would be complexity without a user-visible benefit.

### 6.3 Why Postgres, and what it means for self-hosters
Self-hosters on a Pi run Postgres 16 in a container with about 150 MB resident memory on idle. This is acceptable for the stated target. A `sqlite` build was considered as an alternative for single-user installs; it is not built in v1 because it would double the persistence test matrix and the v2 hosted tier needs Postgres semantics. This is recorded as an unresolved decision in [12](12-risks-decisions.md) with a trigger: if testers cannot run Postgres comfortably on the reference Pi, reopen it.

---

## 7. Offline

| Asset | Strategy |
|---|---|
| App shell (HTML, JS, CSS, fonts, icons) | Precached by the service worker at install; updated with a "New version available" prompt, never silently mid-session. |
| Workspace documents and entities | Full copy in IndexedDB; read locally first; sync when online. |
| Module state | Local store is authoritative for reads; writes go to the outbox. |
| Remote data (feeds, weather, server status) | Server-cached with TTL; the client keeps the last good copy per module instance and labels it "as of". |
| Plugin code (third-party) | Cached after install, verified against the integrity hash on each load. |
| Attachments (none in v1 except module-local CSV) | Stored in module storage (IndexedDB quota-aware). |

Offline editing works for layout and module state. Anything requiring the server (adding a feed, installing a plugin, export) is disabled with a plain explanation, not hidden. The service worker never caches API responses for mutating routes and never caches responses containing session data.

---

## 8. Backend architecture

### 8.1 Services in one process (v1)

| Module (`apps/server/src/...`) | Responsibility |
|---|---|
| `auth` | Accounts, sessions, password hashing, CSRF |
| `workspaces` | CRUD, membership (single-user owner in v1), templates, bundles |
| `commands` | Receives command batches, validates, applies to Postgres in a transaction, returns seq |
| `sync` | Change feed over WebSocket; serves pull requests by `seq` |
| `entities` | Entity CRUD via commands |
| `plugins` | Install from URL or file, integrity, manifest validation, grants storage |
| `proxy` | Server-side fetch for modules: allowlist, timeouts, size caps, caching ([08 §6](08-security.md#6-network-access)) |
| `checks` | Scheduled HTTP/TCP checks for the Server status module; results stored as time series in a small table |
| `jobs` | In-process scheduler (no Redis in v1); backed by Postgres `SKIP LOCKED` queue for retries |
| `health` | `/healthz`, `/readyz`, metrics endpoint (optional, disabled by default) |

Single process is deliberate: the target is one user on a Pi. The service boundaries are module boundaries in the codebase, so a split is possible later without a rewrite. No microservices.

### 8.2 Static hosting
The same process serves the built web app with long-lived cache headers for hashed assets and `no-cache` for `index.html` and the service worker. The sandbox origin is a separate hostname that serves only plugin assets and the sandbox runtime (see [08 §4](08-security.md#4-sandbox-specification)); it is configured through an environment variable and is optional, which disables third-party modules when absent.

---

## 9. Repository layout

```
mosaic/
├── apps/
│   ├── web/                 React client (Vite), PWA, host shell, bindings to engine
│   └── server/              Fastify API, WebSocket sync, proxy, checks, jobs
├── packages/
│   ├── engine/              Headless canvas engine: camera, state machine, snap, spatial index, document
│   ├── schema/              Zod schemas: domain types, commands, bundle format, manifest — Apache-2.0
│   ├── sdk/                 Module SDK: defineModule, context types, RPC client for sandboxed modules, view-tree types — Apache-2.0
│   ├── sdk-testing/         Mock host and harness for module authors — Apache-2.0
│   ├── ui/                  Design system components (Radix + tokens)
│   ├── tokens/              tokens.json and generator
│   ├── modules/             First-party modules, one package each: calendar, tasks, notes, feeds, reading, project-hub, weather, server-status, chart, start-here
│   └── test-utils/          Fixtures: workspaces, bundles, plugin fixtures
├── plugins/                 Reference third-party plugins (examples used in CI sandbox tests)
├── templates/               Built-in templates (.mosaic.json)
├── deploy/                  Dockerfile, compose files, Caddy example, backup scripts
├── docs/                    This blueprint and ADRs (docs/adr/)
├── tools/                   Repo scripts: token build, contrast check, bundle validator CLI
├── AGENTS.md
└── pnpm-workspace.yaml
```

Dependency rules, enforced by lint:
- `engine` depends on `schema` only. Never on React, the DOM beyond types, or `ui`.
- `modules/*` depend on `sdk` and `ui` (only the tokens and host-provided components), never on `apps/*`, `engine`, or each other. Third-party code never has `ui` at all: it renders the view tree.
- `apps/web` may depend on everything in `packages`, but not on `apps/server`.
- `apps/server` depends on `schema` and no UI packages.
- `sdk` exports types and the RPC client only; it has no dependency on host internals.

### 9.1 Licences by package
- `apps/*`, `engine`, `ui`, `modules/*`, `tools`, `deploy`: AGPL-3.0-only.
- `schema`, `sdk`, `sdk-testing`, `tokens`, `test-utils`, `plugins/*` (reference plugins): Apache-2.0. Rationale in [11 §3](11-deployment-opensource.md#3-licence-strategy).
- `templates/*`: CC-BY-4.0 (content, not code).

---

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| Availability | Single-user; target 99.5% on a home server; graceful offline. |
| Latency | See [10 §5](10-testing-performance.md#5-performance-budgets). |
| Data durability | Commands are acknowledged only after Postgres commit (`synchronous_commit = on`, default). |
| Browser support | Last two versions of Chromium, Firefox, Safari (desktop and iOS 17+). |
| Accessibility | WCAG 2.2 AA ([03 §9](03-ux-interaction.md#9-accessibility)). |
| Security | [08](08-security.md). |
| Upgrade | Schema migrations forward-only with a pre-upgrade `pg_dump` made by the upgrade script. |
| Logging | No personal data in logs at default level; request IDs; no module payloads logged. |

---

## 11. Architecture decision records (ADRs) to write first

| ADR | Decision |
|---|---|
| 0001 | Frames are DOM; edges SVG; minimap Canvas2D; no module content in canvas/WebGL |
| 0002 | In-house canvas engine; rejected tldraw and React Flow with reasons |
| 0003 | Command bus as the only mutation surface |
| 0004 | Layout and module state stored separately |
| 0005 | Three-layer interop; closed connection vocabulary |
| 0006 | Third-party modules in cross-origin sandboxed iframes; first-party in-process; view tree as the module UI contract |
| 0007 | PostgreSQL 16 as the only database in v1 |
| 0008 | Local accounts and server-side sessions; no JWT in browser storage |
| 0009 | No CRDT in v1; CRDT-compatible command shape |
| 0010 | Licence split: AGPL app, Apache-2.0 SDK, schema and format |
| 0011 | No plugin registry at launch; static index from v1.1 |
| 0012 | Undo history is session-scoped |
| 0013 | Undo of remote changes refused rather than merged |
| 0014 | Third-party iframes suspended offscreen; 12 live maximum per canvas |
| 0015 | Front-end UI stack: React 19, Tailwind v4, Radix UI, Lucide, Geist (licences: MIT, MIT, MIT, ISC, OFL) |
| 0016 | Client state, storage and validation: Zustand (MIT), Dexie (Apache-2.0), Zod (MIT) |
| 0017 | Test stack: Vitest (MIT), fast-check (MIT), Playwright (Apache-2.0), axe-core (MPL-2.0) |

---

## 12. Technical risks specific to architecture

Tracked in [12](12-risks-decisions.md). The three that matter most:
- **R-07 Iframe scaling in Safari** under the camera transform. Now limited to host-rendered content: third-party iframes are headless and never scaled ([08 §4.3](08-security.md#43-the-iframe)).
- **R-03 Module count vs. memory on a Pi** (mitigation: suspension and LOD; measured in M2).
- **R-02 Engine complexity** (multi-select, groups, snapping, touch, undo together is a known source of schedule overruns; mitigated by the state machine design and a time-boxed spike in Milestone 1).
