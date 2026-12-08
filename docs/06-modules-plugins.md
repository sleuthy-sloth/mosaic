# 06 — Module and Plugin Architecture

Deliverable 8. This document defines the contract that first-party and third-party modules share, the lifecycle, the interoperation model, versioning, and migration. Security boundaries are specified in [08](08-security.md); persistence shapes in [07](07-data-api.md).

Type sketches below are **specifications**, not implementation. They define names and shapes that `packages/sdk` and `packages/schema` must implement.

---

## 1. Concepts

| Term | Meaning |
|---|---|
| **Module type** | A versioned definition: manifest + code. Identified by reverse-DNS id, e.g. `io.mosaic.tasks`. |
| **Module instance** | One placement of a module type on a canvas: a frame, config, state, and bindings. |
| **Entity** | A workspace-scoped record with a kind (Project, Task, Event, Note, Article, Source). Shared across modules, subject to capabilities. |
| **Port** | A named, typed connection point declared by a module type. |
| **Binding** | A workspace-level connection between two ports of two instances (kind + ports). |
| **Capability** | A permission a module type requests and the user grants per workspace. |
| **Plugin** | A distributable package containing one or more module types (and optionally templates). |

---

## 2. The module contract (SDK v1)

### 2.1 Definition

```ts
// Specification sketch — packages/sdk
defineModule({
  id: 'io.mosaic.tasks',           // reverse-DNS; stable forever
  apiVersion: 1,                   // SDK contract version this module targets
  version: '1.3.0',                // semver of the module itself
  stateVersion: 2,                 // integer; increments on any state shape change
  stateSchema: StateSchema,        // Zod/JSON Schema for module-private state
  configSchema: ConfigSchema,      // JSON Schema subset (see §2.6)
  defaultSize: { w: 360, h: 420 }, // world units
  minSize: { w: 240, h: 200 },
  ports: { ... },                  // §5
  capabilities: [ ... ],           // §7
  commands: { ... },               // §2.4
  keymap: { ... },                 // §2.5
  lod: { summary, glyphIcon },     // §2.3
  migrations: { 1: migrateV1toV2 },// §10
  render(ctx): ModuleView,         // UI entrypoint (see §3)
  onContext?(ctx, context): void,  // ambient context changes
  onPort?(ctx, port, value): void, // inbound port values
  onResume?(ctx), onSuspend?(ctx), // lifecycle hooks
  onDispose?(ctx),                 // unload
});
```

### 2.2 Stability rules
- `id` never changes. Renaming a module is a new id plus a documented migration path (a `supersedes` field in the manifest; the workspace is offered the switch).
- `apiVersion` is an integer. The host supports the current and the previous integer. Removing support takes one major host release with a deprecation notice.
- `version` is semver. A patch or minor release must not change ports, capabilities, or state shape.

### 2.3 Level of detail
A module declares:
- `summary(ctx)` — **optional**. A headline value and one line of context, rendered at 25–59% zoom. If the module declares none, the host derives a default summary from the frame title and module status (title, status dot, one key figure if the manifest declares a `summaryMetric` field name). The host default is what makes LOD cheap for third-party authors; a custom `summary` is an enhancement, not a requirement, and the validator flags only *bad* custom summaries (unavailable at the declared sizes), not missing ones.
- `glyphIcon`: a key into the icon allowlist (or a sanitised SVG, §8.4 of [03](03-ux-interaction.md)). The host always has a fallback (module type icon), so this is also optional.

Below 25%, no module code runs.

### 2.4 Commands
A command is a named, schema-typed operation the module exposes. Host calls it from the palette, keymap, context menu, binding, or API.

```ts
commands: {
  'task.add': { title: 'Add task', input: TaskDraftSchema, reversible: true,  undo: 'task.remove' },
  'task.complete': { title: 'Complete task', input: IdSchema, reversible: true, undo: 'task.reopen' },
  'sync.refresh': { title: 'Refresh from source', input: z.object({}), reversible: false }
}
```

- Module commands run through the command bus ([05 §4.2](05-architecture.md#42-the-command-bus-d6)) with the instance as origin; the server derives the instance identity from the session ([07 §5](07-data-api.md#5-state-isolation-in-storage)).
- `reversible: true` requires an `undo` command or an inverse produced by the reducer.
- A command cannot touch another instance's state. Cross-instance effects use entities or ports.

### 2.5 Keymap
Declared key → command mapping, active only when the frame has focus in Use mode. Declared keys are listed in the palette. Conflicts with host shortcuts are rejected at validation.

### 2.6 Config schema
A restricted JSON Schema subset: `string`, `number`, `integer`, `boolean`, `enum`, `array` of primitives, `object` with ≤ 2 levels, and the custom formats `entity-ref:<Kind>`, `colour:glaze`, `duration`, `url:https`, `cron`, `timezone`. Each property may set `title`, `description`, `group`, `default`, `x-control` (hint for the form generator). No `$ref` to remote documents, no `if/then`, no `patternProperties` (keeps the form generator simple and the validator predictable).

---

## 3. The render context

`render(ctx)` returns a view description. First-party modules return React elements; third-party modules return a view through the RPC protocol (§9). Both receive the same `ctx`:

```ts
interface ModuleContext {
  instance: { id: string; config: Readonly<Config>; frame: { w: number; h: number } };
  state: {
    get(): State;                       // current state, validated
    set(patch: Partial<State>): void;   // becomes a command with origin 'module'
    subscribe(fn: (s: State) => void): Unsub;
  };
  entities: {
    get(ref: EntityRef): Promise<Entity | null>;      // requires entities.read:<kind>
    query(q: EntityQuery): Promise<Page<Entity>>;     // requires entities.read:<kind>
    subscribe(q: EntityQuery, fn): Unsub;              // requires entities.read:<kind>
    create(kind, draft): Promise<EntityRef>;           // requires entities.write:<kind>
    update(ref, patch): Promise<void>;                 // requires entities.write:<kind>
    remove(ref): Promise<void>;                        // requires entities.write:<kind>, goes to trash
  };
  ports: {
    emit(port: string, value: PortValue): void;        // output ports only
    receive(port: string, fn: (v: PortValue) => void): Unsub; // input ports only
  };
  context: {
    get(): AmbientContext;                              // selection, timeWindow, activeProject
    subscribe(fn): Unsub;
  };
  net: {
    fetch(url: string, init?): Promise<Response>;      // proxied; requires network.fetch:<pattern>
  };
  storage: {
    get(key): Promise<unknown>; set(key, value): Promise<void>; // private KB quota
  };
  ui: {
    toast(msg: string, opts?): void;
    requestFocus(): void;
    openSendTo(ref: EntityRef): void;                  // invokes host "Send to…"
    confirm(opts): Promise<boolean>;                   // host-rendered dialog
  };
  theme: Readonly<TokenSubset>;                        // see 04 §4.3
  locale: string;
  reducedMotion: boolean;
  log(level, msg, data?): void;                        // lands in host log, redacted
}
```

Rules:
- Calls without the required capability reject with a typed `CapabilityDenied` error that names the capability. They never silently return empty data.
- `state.set` is validated against `stateSchema` and is undoable only if the module declares its state command reversible.
- `ui.confirm` is the only way to show a modal; modules cannot render overlays that escape their frame.
- Modules receive their scheduling primitives from the host (`ctx.setTimeout`, `ctx.setInterval`, `ctx.on(event)`, `ctx.signal`) rather than the globals. This is what makes timer and handler isolation (ISO-02/03/04) enforceable for in-process modules rather than best-effort.

---

## 4. Lifecycle

```
discovered ──► installed ──► loaded ──► instantiated ──► mounted ◄──► suspended
                  │             │             │              │
                  ▼             ▼             ▼              ▼
              disabled      failed        (placed)       unloaded ──► (uninstalled)
```

| State | Entry condition | Host behaviour | Module sees |
|---|---|---|---|
| **discovered** | Manifest fetched (URL, file, or index) | Validate manifest schema; compute integrity; show permission list | Nothing |
| **installed** | User confirms, grants chosen | Store bundle, manifest, grants (per workspace) | Nothing |
| **loaded** | First use in a workspace, or app start with instances present | Verify integrity; load code (in-process or sandbox); check `apiVersion` supported | `init` (sandbox: `hello` handshake) |
| **instantiated** | Instance created or restored | Create state store (migrating if needed, §10); apply config | `render` with ctx |
| **mounted** | Frame enters viewport (+1 viewport margin) and LOD ≥ Summary | Mount view | `onResume` |
| **suspended** | Frame leaves viewport margin, or the 12-iframe cap is exceeded | Unmount view; keep state; for sandbox, destroy iframe | `onSuspend` (best effort; no async work allowed) |
| **unloaded** | Instance removed, or module disabled | Dispose ports and subscriptions; keep state in trash for 30 days | `onDispose` |
| **failed** | Load error, integrity mismatch, unsupported `apiVersion`, repeated crashes (§11) | Instances show the error tile; no code runs | Nothing |
| **disabled** | User disables | Instances show a placeholder with "Enable"; config and state preserved | Nothing |

Hard rules:
- Suspension is never a reason to lose state. The host, not the module, owns durable state.
- `onSuspend` must not perform network I/O. The host does not wait for it.
- Loading is lazy: a module type's code loads on first instance mount, not at app start.
- At Summary LOD, module code is mounted but **throttled**: subscriptions deliver at most once per second and timers run at reduced frequency. Only Full LOD instances receive per-event updates. (This keeps the 03 §2.5 performance lever real when many frames are at Summary zoom.)

---

## 5. Ports and value types

### 5.1 Value types (closed; six in v1)

| Type | Representation | Notes |
|---|---|---|
| `EntityRef<K>` | `{ kind: K, id: string, workspaceId }` | K is an entity kind |
| `EntityList<K>` | `EntityRef<K>[]`, max 500 | Ordered |
| `TimeRange` | `{ start: iso8601, end: iso8601, zone: IANA }` | End exclusive |
| `Date` | `{ date: 'YYYY-MM-DD', zone: IANA }` | Calendar day |
| `Text` | UTF-8 string, max 10,000 characters | |
| `Number` | finite IEEE-754 number, with optional `unit` tag | No NaN, no Infinity |

Plugins cannot add value types in v1, and "value subtypes" (mentioned in [02 BND-07](02-prd.md)) means only this: a plugin's *entity kind* may define a field whose type is one of the six above. It does not create a new nominal type, cannot change port compatibility, and is not a loophole to D4. Plugins cannot add connection kinds in any version.

### 5.2 Port kinds (closed; four in v1)

| Kind | Direction | Behaviour |
|---|---|---|
| **output** | emits | Publishes the current value on change. Consumers receive the latest value, not a stream of events. |
| **input** | receives | Accepts one value type; holds the latest value; the module decides how to show it. |
| **action** | receives, triggers | Accepts a value type and runs a named command on the module (e.g. "add task to project"). Stateless. |
| **context** | publishes ambient | Publishes into the workspace ambient context (`selection`, `timeWindow`, `activeProject`). Only one per context key per instance. |

### 5.3 Declaration in the manifest

```json
"ports": [
  { "id": "article",  "kind": "output", "type": "EntityRef<Article>", "label": "Selected article" },
  { "id": "project",  "kind": "input",  "type": "EntityRef<Project>", "label": "Project to show" },
  { "id": "add-task", "kind": "action", "type": "EntityRef<Task>",    "command": "task.addFromDrop", "label": "Add task to this list" }
]
```

---

## 6. Entity kinds (v1)

| Kind | Key fields (schema v1) | Typical owner module | Notes |
|---|---|---|---|
| **Project** | `title`, `status`, `due?`, `colour`, `notes?` | Project hub | Anchor for `scopes` |
| **Task** | `title`, `done`, `due?`, `projectRef?`, `eventRef?` | Tasks | |
| **Event** | `title`, `start`, `end`, `zone`, `location?`, `source` (local/ics), `recurrence?` | Calendar | `recurrence` is an optional RFC 5545 RRULE string with `exdates` (v1 imports and stores it; the calendar module expands on read. No recurrence editor in v1 — see [07 §3.5](07-data-api.md#35-entities)) |
| **Note** | `title`, `body` (Markdown), `refs[]` | Notes | Body is bounded at 200 KB |
| **Article** | `title`, `url`, `published`, `feedRef`, `summary`, `bodyCache?` | Feed reader | `bodyCache` is host-fetched via proxy |
| **Source** | `name`, `kind` (http/tcp/feed/homeassistant), `interval`, `lastStatus`, `targetLabel` | Server status, Feed reader | The probed address is **not** in the entity: it lives in `check_targets`, readable only by the host ([07 §3.9](07-data-api.md#39-versioning-sharing-server-checks-migrations)), so a module with `entities.read:Source` never learns the owner's internal hosts |

Entity schemas:
- Are versioned per kind (`schemaVersion`). Changes are **additive** within a version (new optional fields). Breaking changes create a new version with a migrator, applied by the server on read or by a background job.
- Carry `provenance: { moduleId, instanceId?, at }`.
- Are validated by the command pipeline on write, so no module can write a malformed entity to another module's readers.
- Cannot contain module-private state. If a module needs data beyond the entity schema, it uses its own state and leaves the entity clean.

### 6.1 Ownership
Entities have a creator (provenance), not an owner. Any instance with `entities.write:<kind>` can update or trash an entity. Trash is the recovery mechanism. This is a deliberate simplification for a single-user system; multi-user (P2) introduces ownership.

---

## 7. Capabilities

Capabilities are granted per workspace at install, and can be changed later.

| Capability | Meaning | Default for first-party | Plain-language prompt |
|---|---|---|---|
| `entities.read:<Kind>` | Read entities of the kind | Granted | "Read your Tasks" |
| `entities.write:<Kind>` | Create, update, trash entities of the kind | Granted | "Create and change your Tasks" |
| `network.fetch:<pattern>` | Fetch URLs matching the pattern through the server proxy | Declared per module | "Connect to example.com" |
| `storage.local` | Module-private key-value storage, 5 MB default quota | Granted | "Keep its own data on this device" |
| `clipboard.write` | Copy text | Granted | "Copy text to your clipboard" |
| `notify.local` | In-app toasts only (no OS notifications in v1) | Granted | — |
| `context.write` | Publish ambient context (declared via context ports) | Declared per port | "Share what you select with other modules" |

Capabilities are never granted by the module itself. There is no capability for: DOM access to the host, cookies, the session, other modules' state or storage, arbitrary hosts without a pattern, camera or microphone, geolocation, file system access (beyond the import and export dialogs, which are host-run), or OS notifications. Those are excluded from v1 entirely, not deferred to a prompt.

Pattern syntax for `network.fetch`: exact host or `*.host`, optional path prefix. No wildcard TLDs, no IP literals outside a declared allowlist, no redirects to a different host without re-check.

---

## 8. Bindings

### 8.1 Compatibility

An output of type `T` can connect to an input or action of type `U` when:
- `T == U`, or
- `T = EntityRef<K>` and `U = EntityRef<K>` (same kind), or
- `T = EntityRef<K>` and `U = EntityList<K>` (accepts a single item as a list of one), or
- `T = Date` and `U = TimeRange` only via `scopes` with an explicit day projection (the host inserts the day range; the user sees "Day: 14 Mar").

Everything else is incompatible, and the reason is shown. A `TimeRange` output cannot connect to the Chart module's `EntityList` input: the `shares-time` example in [03 §1.2](03-ux-interaction.md#12-the-five-connection-kinds) (Calendar week → Chart x-axis) requires Chart to declare a `TimeRange` input port for its x-axis window, which is a P0 addition to Chart's manifest in [02 §4](02-prd.md#4-first-party-module-set).

### 8.2 Connection kinds (closed; five in v1)

| Kind | From → To | Host semantics | Constraints |
|---|---|---|---|
| `feeds` | output → input | On each source change, the target's `receive` is called with the value. | Acyclic graph (checked on add). Max depth 8. Coalesced per frame. |
| `scopes` | context → input | The target's `onContext` is called; the target filters its content by the context value. | The target declares which context keys it honours. |
| `drops-to` | entity drag → action | A dropped entity of the matching kind invokes the action's command. | Dragging is 1:1 with the pointer; the drop triggers once. |
| `reveals` | output (EntityRef) → focus | Selecting in source requests focus or scroll in target; no data changes. | Target declares a `reveal(ref)` handler; otherwise the binding is refused at creation. |
| `shares-time` | TimeRange output ↔ TimeRange input | Both bind to one shared time window, with a visible "linked" chip. | Symmetric; one shared value; circular updates suppressed by identity check. |

Cycle rule: `feeds` and `shares-time` are checked for cycles. `scopes`, `drops-to` and `reveals` are checked for depth only (a `reveals` cycle is harmless; a `scopes` cycle is rejected).

### 8.3 Propagation semantics
- Updates are **pull-latest, push-notify**: a change is queued and delivered once per animation frame per target, carrying the latest value. Intermediate values are dropped.
- Values are immutable snapshots. A module cannot mutate a value it received.
- Propagation is synchronous within a frame's delivery step, with a budget of 4 ms; over budget, delivery is deferred to the next frame and logged.
- Bindings are not persisted as code; they are data (`binding` rows, [07](07-data-api.md)).

### 8.4 Why only five kinds
Each kind has a user-visible meaning that can be stated in one sentence and an inspector label. A sixth kind has to justify the same. Arbitrary transforms, conditionals and fan-in reducers are not offered because they turn the canvas into a programming surface ([01 §3.7](01-vision-market.md#37-how-mosaic-avoids-the-two-failure-modes-it-is-accused-of)).

### 8.5 Projection
The only transform permitted inside a binding is **projecting a field** of the value: `article.title`, `event.start`. The field list is taken from the value type's schema. Projection is a path, not an expression.

---

## 9. Sandbox protocol (third-party modules)

- The module's bundle loads into an iframe served from the sandbox origin, with `sandbox="allow-scripts"` (no `allow-same-origin`, no forms, no popups, no top navigation).
- The host and the module communicate through `postMessage` with a typed envelope: `{ v: 1, id, kind: 'call' | 'reply' | 'event', method, payload }`. **Origin identity is not established by reading `event.origin`:** a sandboxed iframe's origin is opaque (`"null"`) in every browser, so a string comparison carries no information. Instead: the host verifies `event.source === iframe.contentWindow`, includes a per-instance nonce in the bundle URL (`/r/<hash>/#n=<nonce>`), and requires the module to echo it in its first message. On success the host opens a `MessageChannel` and transfers one port to the iframe; all subsequent traffic flows on that port, and messages arriving on any other port or window are dropped. This replaces the per-browser origin-string hedge with a mechanism that behaves identically everywhere (tested per browser, [10 §3](10-testing-performance.md#3-security-tests)).
- Every RPC method is in an allowlist keyed by the granted capabilities. Unknown methods are dropped and logged.
- Payload size: 256 KB per message; 200 messages per second per instance (rate limited; excess is queued up to 1,000, then the instance is suspended).
- The module's `render` returns a **view tree** (serialisable, not HTML): elements from a fixed component vocabulary (`Stack`, `Row`, `Text`, `Heading`, `Button`, `IconButton`, `List`, `ListItem`, `Field`, `Select`, `Toggle`, `Chart`, `Table`, `Empty`, `Error`, `Image`, `Progress`, `Badge`). Third-party modules cannot emit arbitrary HTML or CSS, so the host renders everything with its own components.

This is the most restrictive part of the design and the one with the most product cost: third-party modules get the host's component vocabulary, not free DOM. That trade is accepted deliberately and explained in [08 §4](08-security.md#4-sandbox-specification). It is also what makes the theme and accessibility guarantees enforceable for community code.

Trade-off, stated plainly: a view-tree vocabulary limits what community modules can look like. The first-party components cover the common patterns (lists, forms, charts, tables); the vocabulary is extended by SDK minor releases, reviewed as a public API. A module that needs more than the vocabulary can be first-party, or wait.

---

## 10. Versioning and migration

### 10.1 Four version axes

| Axis | Type | Changed by | Compatibility rule |
|---|---|---|---|
| Plugin package | semver | Plugin author | Install and update are user-initiated |
| Module `apiVersion` | integer | SDK maintainers | Host supports N and N−1 |
| Module `stateVersion` | integer | Module author | Monotonic; migrations are required for each step |
| Entity `schemaVersion` | integer per kind | Host maintainers | Additive within version; breaking → new version + migrator |

The bundle format has its own version (`format: "mosaic.workspace/1"`) and the manifest has `manifestVersion`. Both are in [07](07-data-api.md).

### 10.2 State migrations

- `migrations: { 1: (s) => s2, 2: (s) => s3 }`: each function is **pure**, takes state at version `n` and returns state at version `n+1`.
- **Where migrations run depends on the execution class:**
  - **First-party (in-process):** migrations run lazily on instance load in the host, before `render`. The migrated state is written back with the new `stateVersion` only after the whole chain succeeds.
  - **Third-party (sandboxed):** the host never executes plugin code. The sandboxed module performs its own migration inside the iframe against the state the host sends during the `hello` handshake, and returns the migrated state plus the new `stateVersion` as the first RPC reply. The host validates the reply's `stateVersion` is exactly `stored + 1` per step and validates the migrated state against the manifest's `stateSchema` *only if the manifest declares it as declarative JSON Schema*; otherwise the module's assertion of validity is trusted within the migration guard, and the prior state is retained in `module_state_backups` for rollback. A plugin that cannot complete its migration reports `migration_failed` and the instance becomes read-only with the error tile (below). The host never `eval`s or imports plugin migration code.
- Before writing, the host keeps the prior state as `state_backup` (one revision) for rollback, and records a migration event.
- A migration that throws leaves the instance **read-only** with the error tile, "This module's data is from an older version and couldn't be upgraded," and an action to "Open raw state" (JSON view) and "Reset module data" (to trash, recoverable 30 days).
- An instance whose stored `stateVersion` is **higher** than the installed module supports (a downgrade) is not loaded; the user is told to reinstall the newer version, and the raw state stays intact.

### 10.3 Module version pinning and updates

- Each instance records the module version it was last loaded with. Workspaces pin the **version range** (e.g. `^1.3.0`) per module type, not per instance.
- Updates do not happen silently. The Settings → Plugins screen shows available updates with the changelog and any **new capabilities** requested. A new capability requires a fresh grant; until then the module runs without it and says which feature is off.
- A major version of a plugin is treated as a new install for grants purposes.

### 10.4 Entity schema migrations
Entity kinds change rarely. When a breaking change is needed, the host writes a new `schemaVersion` and a migrator that runs as a server job over all entities of that kind in the workspace, in batches of 500, idempotent, with a dry-run report first. The old version is readable for one major host release.

### 10.5 Testing migrations
- Every module keeps a **fixture corpus**: a stored state for each historical `stateVersion`, committed to the repository. CI migrates each to the current version and asserts that the result validates against the current `stateSchema`.
- Migrations are property-tested for idempotence where they are meant to be (re-running on current-version state is a no-op via the version guard).
- Manifest and bundle files from every released version are kept in `packages/test-utils/fixtures/` and must still import.

---

## 11. Error isolation

| Failure | Containment | User sees |
|---|---|---|
| Render throws (first-party) | React error boundary per frame | Error tile in that frame |
| Event handler throws | Modules receive events only through host-mediated primitives (`ctx.on`); the host dispatcher wraps each dispatch in a try/catch, logs, and marks the instance degraded | Status dot; module continues |
| Async promise rejects unhandled | Promises created inside host-mediated primitives are attributed to the instance and logged against it. Rejections escaping from module-created globals are caught by the window-level handler, logged as unattributed, and never shared with other modules | Status dot (best-effort attribution for globals) |
| Timer throws (first-party) | Timers are host-mediated (`ctx.setTimeout`); each callback is wrapped, logged, and the instance marked degraded | Status dot |
| Infinite loop / blocking main thread (first-party) | Not containable in-process. Detected by a watchdog that samples long tasks; the frame is flagged, and first-party modules are required to pass the perf budget in CI. | Possible UI jank; flagged in dev |
| Sandboxed module hangs | Heartbeat every 1 s; no reply in 5 s → the host marks it unresponsive and destroys the iframe | "This module stopped responding." with Restart |
| Sandboxed module crash | iframe `error` event or RPC timeout | Error tile |
| Crash loop | 3 failures in 5 minutes → auto-suspend and require user "Restart" | Error tile with "Automatic restart paused" |
| Malformed RPC | Dropped and counted; 50 in a minute → instance suspended | Status dot |
| Resource over quota | Refused with `QuotaExceeded`; the module decides how to react | Toast (if the module shows one) |

Principle: a module can fail in any way, and the workspace must still be usable. The host never shares a thrown exception with another module, and never displays a module's raw error text beyond the details view. Isolation guarantees for in-process modules are exactly as strong as the host-mediated primitives above; a first-party module using bare `setTimeout` or raw DOM events outside the SDK is a lint error, not an accepted style.

---

## 12. What is deliberately not in v1

| Not in v1 | Why | When it is reconsidered |
|---|---|---|
| WebAssembly-compiled plugins | Adds toolchain and sandbox complexity without solving the view-tree need | After 6 months of third-party use with real perf complaints |
| Plugins with free DOM | Breaks theme, a11y, and isolation guarantees | Never for community code |
| Custom value types | Each one is a permanent compatibility commitment | P1, with review, if three or more modules ask for the same shape |
| Plugins defining connection kinds | Turns the canvas into a programming environment | Not planned |
| Server-side module code | Plugins would run on the server with its credentials | Not planned in v1; a worker model is a v2 study |
| Cross-module state reads | Violates MOD-05 | Not planned |
| Module-to-module direct messaging outside ports | Creates hidden coupling | Not planned |
| Plugin-defined entity kinds | Needs a registry for entity schema ownership | P1 |

---

## 13. Developer experience (for SDK contributors)

- **`mosaic-sdk create`** scaffolds a module with manifest, tests, and a sample fixture (P1 CLI; v1 is a template repository).
- **`@mosaic/sdk-testing`** provides a mock host: an in-memory workspace, a fake entity store, a simulated context, and an assertion helper for port emissions. Module tests run in Vitest without a browser.
- **Manifest validator** (`tools/validate`) checks schema, id format, port types, capability patterns, config schema subset, migration chain completeness, and fixture presence. Runs in the module's CI.
- **Dev server** (P1): hot-reloading sandbox on a local origin with the same CSP as production, so developers hit the real constraints early.
- **Documentation**: a module author guide with a worked example (a feed reader module, end to end), a capability reference, a view-tree component reference, and a "what you cannot do and why" page. The "cannot do" page is required before the SDK is published, because it is the first thing sceptical developers read.

---

## 14. Worked example: how two modules cooperate with no custom code

Scenario: "Show the article I select in the reading panel, and add a note about it to the current project."

1. **Feed reader** (`io.mosaic.feeds`) declares output port `article: EntityRef<Article>`. When the user selects an article, it emits.
2. The user draws `feeds` from `article` to the **Reading panel** (`io.mosaic.reading`) input `article`. The panel renders the body via `bodyCache` (host-fetched through the proxy).
3. The user has the **Project hub** (`io.mosaic.project`) on the same canvas with context port `activeProject` (kind `context`). They draw `scopes`.
4. The user drags the article from the Reading panel onto the **Notes** frame. Notes accepts `EntityRef<Article>` as a reference (not a binding): it creates a Note with `refs: [article]`. This is an entity operation, not a wire.
5. Undo reverses the Note creation in one step; undo again removes the `feeds` binding if it was just created.

Nothing in this sequence required the user to write configuration, and only one binding was drawn. The rest is shared entities and ambient context, which is the intended ratio (rule R1, [03 §1.1](03-ux-interaction.md#11-the-rules-that-make-it-coherent)).
