# 10 — Testing and Performance Strategy

Deliverable 14. This document says what must be tested, how, with which tools, and against which numbers. Acceptance criteria referenced as AC-* are defined in [02 §7](02-prd.md#7-mvp-scope-and-acceptance-criteria).

---

## 1. Test pyramid and tools

| Layer | Share of tests | Tools | Runs |
|---|---|---|---|
| Unit (pure engine, reducers, snap solver, state machine, validators) | ~55% | Vitest | Every PR, < 60 s |
| Property-based (undo, snapping, bundles, command sequences, DST boundaries) | ~10% | fast-check on Vitest | Every PR with a fixed seed set; nightly with 10,000 cases |
| Component (`packages/ui`, module views, inspector) | ~15% | Vitest with a DOM environment and Testing Library | Every PR |
| Integration (server routes, Postgres, proxy, sync) | ~10% | Vitest against a real Postgres 16 container | Every PR |
| End-to-end and visual | ~5% by count, most of the UI confidence | Playwright (Chromium, Firefox, WebKit), axe-core | Every PR for smoke; nightly full |
| Performance | Separate suite | Playwright tracing, in-page `requestAnimationFrame` probes, a fixture generator | Nightly; pre-release on the Pi |
| Security | Separate suite | Vitest and Playwright against the sandbox origin | Every PR for unit-level checks; nightly full |
| Manual exploratory and assistive technology | Session-based | NVDA, VoiceOver, keyboard only | Weekly; at each milestone |

Playwright is chosen over Cypress because the sandbox requires two origins and a cross-origin frame, which Playwright handles directly. Tests run against the production build, not the dev server, so CSP and headers are exercised.

---

## 2. Canvas interaction tests

Most of these run **without a DOM** against the engine's state machine, by feeding events and asserting on emitted commands. Browser tests cover only what the DOM changes.

| Area | Test | Layer |
|---|---|---|
| Camera | Screen↔world round trip is identity within 1e-9 for random zoom and pan | Unit, property |
| Camera | Zoom anchored at the pointer keeps the world point under the pointer fixed | Unit, property |
| Camera | Zoom clamps to [10%, 400%] | Unit |
| Hit testing | Topmost frame wins by `z`; groups share a band; locked frames are hit but not movable | Unit |
| Snapping | Output within threshold of input; Alt returns input unchanged; grid rounds to 8 | Property |
| Snapping | Equal-gap guide appears only when gaps match within 1 unit | Unit |
| Gestures | Pointer cancel and Esc restore exact pre-gesture geometry | Unit |
| Gestures | Two-pointer pinch zooms and pans without moving frames | Unit |
| Modes | Use mode: drag on frame does not move it; Edit mode: it does | Unit, E2E |
| Keyboard | Every action in [03 §3.6](03-ux-interaction.md#36-keyboard-map) is reachable and produces the same command as the pointer path | E2E, per action |
| Touch | Long-press opens context menu; every drag has a menu equivalent | E2E with touch emulation |
| Outline | Tree order equals stack order; Enter focuses the frame; rename works | Component, E2E |
| LOD | Frames below 25% zoom have no mounted module (checked via a mount registry); Summary-level instances receive updates at most 1 Hz | Integration |

Browser coverage: Chromium, Firefox and WebKit for the pointer and keyboard suites; WebKit is not optional, because Safari is a target browser.

---

## 3. Security tests

These implement [08](08-security.md). A failure here blocks release.

### 3.1 Sandbox and isolation

| ID | Test | Expected |
|---|---|---|
| SEC-01 | Plugin reads `document.cookie` | Empty string; no session cookie visible |
| SEC-02 | Plugin accesses `window.parent.document` | Throws `SecurityError` |
| SEC-03 | Plugin calls `fetch('/api/v1/workspaces')` on the main origin | Blocked: CSP `connect-src 'none'` and opaque origin; no session sent |
| SEC-04 | Plugin calls `fetch` to an arbitrary external host | Blocked by CSP before any network |
| SEC-05 | Plugin attempts `localStorage` / `indexedDB` of the host | Throws or returns empty; no host data |
| SEC-06 | Plugin attempts `window.open`, form submit, top navigation | Blocked by sandbox attributes |
| SEC-07 | Plugin attempts to load a stylesheet or font from anywhere | Blocked by CSP |
| SEC-08 | Plugin sends a message from a second frame it created | Dropped at `event.source` check; counted |
| SEC-09 | Plugin sends a message on a channel port that was never transferred to it | Dropped and counted |
| SEC-10 | Second iframe replays the handshake (same bundle URL, wrong or reused nonce) | Handshake refused; no port opened |
| SEC-11 | Per-browser handshake verification (Chromium, Firefox, WebKit) | Handshake + port transfer works identically on all three; a browser where it cannot be verified has third-party modules disabled (the disable path is itself asserted) |
| SEC-12 | Throttling probe: 1×1 offscreen iframe keeps replying to heartbeats in all three browsers | No false "stopped responding" over a 10-minute idle run |
| SEC-13 | Request to `/api/v1/...` with the sandbox hostname as `Host` header | 404 before routing; no API surface on the sandbox origin |

### 3.2 Capabilities and RPC

| ID | Test | Expected |
|---|---|---|
| SEC-14 | Plugin without `entities.read:Task` calls `entities.query` | `CapabilityDenied` naming the capability; no data |
| SEC-15 | Plugin with read but without write calls `entities.create` | `CapabilityDenied` |
| SEC-16 | RPC method not in allowlist | Dropped, logged, counted |
| SEC-17 | Payload over 256 KB | Dropped |
| SEC-18 | 500 messages in one second | Rate limit engages; suspend after queue overflow |
| SEC-19 | Grant revoked mid-session | Next call denied within 1 s |
| SEC-20 | Plugin v1.0 granted; v1.1 adds `network.fetch` | v1.1 runs without it; the feature reports "not allowed" |
| SEC-21 | Module attempts to write another instance's state (server side, forged `instanceId`) | Rejected; identity derived from session |
| SEC-22 | Plugin supplies `secretRef` it was not bound to | Rejected |
| SEC-23 | Plugin attempts to read a secret value | Impossible by API; the response contains no secret bytes (scan of all responses in the suite) |
| SEC-24 | Module reads ambient context without declaring `honoursContext` | Refused at load; the validator rejects the manifest |

### 3.3 Proxy

| ID | Test | Expected |
|---|---|---|
| SEC-25 | Target resolves to `127.0.0.1`, `10.0.0.5`, `169.254.169.254`, `fd00::1`, `::ffff:127.0.0.1`, `64:ff9b::7f00:1` (NAT64-embedded IPv4), `2002:7f00:1::` (6to4-embedded IPv4), decimal host `http://2130706433/` | All refused, for plugins |
| SEC-26 | DNS rebinding: first resolution public, second private | Refused: connection pinned to the first checked address |
| SEC-27 | Redirect chain public → private | Refused at the private hop |
| SEC-28 | Redirect to a host not in the grant | Refused |
| SEC-29 | Response of 5 MB | Cut at 1 MB; error reported |
| SEC-30 | `Set-Cookie` in response | Stripped |
| SEC-31 | URL with credentials `https://user:pass@host` | Refused |
| SEC-32 | `http://` target for plugin | Refused |
| SEC-33 | Server status check of a private target without `allow_private` | Refused; with it, allowed, and the plugin path cannot set the flag (RPC schema test) |
| SEC-34 | Server status HTTP check of a private target with a query string | Rejected at target creation |
| SEC-35 | Private-target check result read by a module, or present in a share snapshot | `status_code` and `detail` redacted; only ok/latency visible |
| SEC-36 | Slowloris response (1 byte per second) | Timeout at 10 s |
| SEC-37 | Feed resolving to a private address | Refused with the plain message ([08 §6.5](08-security.md#65-feeds-and-remote-content-first-party)) |

### 3.4 Host and content

| ID | Test | Expected |
|---|---|---|
| SEC-38 | Feed body with `<script>`, `onerror`, `javascript:` link, `<iframe>`, `<svg onload>` | All removed at ingest and at render |
| SEC-39 | Sanitiser fuzz corpus (500 cases from public XSS corpora, licence-checked) | No script executes in the rendered DOM |
| SEC-40 | View tree containing HTML string in `Text` | Rendered as text, escaped |
| SEC-41 | View tree with unknown node type or depth > 24 | Module error state; host unaffected |
| SEC-42 | Malicious SVG icon at install (script, external href) | Rejected at install |
| SEC-43 | Remote image in Reading panel before "Load images" | No request made |
| SEC-44 | Host CSP | Inline script injection blocked; `frame-src` restricted to sandbox origin |
| SEC-45 | `frame-ancestors` | Host cannot be framed by another origin |

### 3.5 Auth, sessions and shares

| ID | Test | Expected |
|---|---|---|
| SEC-46 | Mutating request without `X-Mosaic-Request` | 403 |
| SEC-47 | Mutating request with foreign `Origin` | 403 |
| SEC-48 | `POST /setup` after a user exists | 409; race test with 20 concurrent requests creates exactly one user |
| SEC-49 | 6 login attempts in a minute | Sixth rate-limited |
| SEC-50 | Login timing for unknown vs. known user | Difference within measurement noise (median over 200 samples) |
| SEC-51 | Password change | All other sessions revoked |
| SEC-52 | Session token in DB | Only SHA-256 stored (schema test) |
| SEC-53 | WebSocket handshake with a foreign `Origin` | Upgrade rejected |
| SEC-54 | WebSocket handshake without a session cookie | Upgrade rejected |
| SEC-55 | Share token brute force | Lockout after 20 failures per hour per IP |
| SEC-56 | Share snapshot contains module state, entity bodies, check targets, grants or secrets | Never (fixture scan) |
| SEC-57 | Share page sends `Referrer-Policy: no-referrer` | Header present |
| SEC-58 | Logs during the full E2E run | No secret values, session tokens, entity bodies, or handshake nonces (grep over captured logs) |

### 3.6 Import, bundles and integrity

| ID | Test | Expected |
|---|---|---|
| SEC-59 | 60 MB bundle | Rejected at 50 MB |
| SEC-60 | Nesting depth 40 | Rejected |
| SEC-61 | `__proto__` and `constructor` keys at depth | Rejected |
| SEC-62 | Frame references a non-existent instance | Line-level error; nothing written |
| SEC-63 | Bundle declares a plugin | Placeholder only; no install, no network |
| SEC-64 | Bundle with a secret value inserted | Secret ignored; not stored |
| SEC-65 | Tampered plugin bundle on disk (byte flipped after install) | Load refused at integrity check; instance shows the error state; no code runs |

### 3.7 Process

- The security suite is in `tests/security/`, reviewed like production code.
- A new capability, RPC method, proxy rule or sandbox attribute must come with a test in this suite in the same PR (agent rules in [AGENTS.md](../AGENTS.md)).
- Findings are tracked as security issues; critical and high findings block release; medium findings need a written acceptance.

---

## 4. UI and accessibility tests

### 4.1 Automated

- **axe-core** on every screen state listed in [03 §7](03-ux-interaction.md#7-screens) and every module state in [04 §9](04-design-system.md#9-module-design-standards), in each theme (Paper, Ink, Graphite, High contrast) and each glaze used in fixtures. Zero serious or critical violations (AC-10).
- **WCAG 2.2 criteria that axe does not catch** are verified explicitly and named in the release checklist: 2.5.7 dragging movements (every drag has a "Send to…" / "Link to…" / menu path), 2.5.8 target size, 1.4.4 text resize to 200%, 2.4.11 focus not obscured. AC-10 is not claimed by an axe run alone.
- **Contrast check** on semantic token pairs at build time ([04 §3.4](04-design-system.md#34-contrast-rules-enforced)).
- **Target size** check at 24 px pointer and 44 px touch on the Playwright run.
- **Reduced motion** run: `prefers-reduced-motion: reduce` emulation; assert that transitions are ≤ 100 ms and no transforms animate.
- **Forced colours** run (`forced-colors: active`): assert that status and focus remain visible via screenshot comparison on the critical screens.
- **Visual regression** snapshots: the Start here template, each module state, the mobile stack, and the empty canvas, in Paper and Ink. A diff needs a reviewer's approval.

### 4.2 Keyboard

- Keyboard-only run of journeys J1–J10 (§12) with the mouse disabled in Playwright. Every journey must complete.
- Focus order test: `Tab` from the top bar reaches canvas tabs, canvas, then frames in stack order.
- Focus-not-obscured test (2.4.11): focus a frame partially behind a sheet; it scrolls into view with the 16 px margin.

### 4.3 Assistive technology (manual)

- NVDA with Firefox and Chromium on Windows; VoiceOver with Safari on macOS and iOS for the phone stack.
- Scripted sessions: create a module from the library, configure it, link two modules, undo, use the Outline view to find a frame by name.
- Run at each milestone and before release. Findings are triaged as bugs with the WCAG criterion named.

---

## 5. Performance budgets

### 5.1 Reference hardware

| Role | Reference | Notes |
|---|---|---|
| Client, desktop | 2021 4-core laptop, 16 GB RAM, Chromium stable | Primary budget target |
| Client, phone | Mid-range Android (2022-era), Chromium; and iPhone of the same era, Safari | Mobile budget, 4× CPU throttling in emulation as a proxy |
| Server | Raspberry Pi 5, 8 GB, SSD, Docker, Postgres 16 in a container | Primary server target |
| Server (CI) | 4 vCPU Linux runner | Regression detection only; not the absolute target |

### 5.2 Canvas and interaction

| Metric | Target | Method | Gate |
|---|---|---|---|
| Pan and zoom frame rate, 100 frames | ≥ 55 fps at p75; ≥ 45 fps at p95 | rAF probe over 10 s gesture | **M1/M6 (AC-02)** |
| Drag of one selected frame, 100 frames | ≥ 55 fps at p75 | rAF probe | **M1/M6 (AC-02)** |
| Pointer to paint latency during drag | ≤ 16 ms at p95 | Event timestamp to next paint | M1 |
| Frame resize, 100 frames | ≥ 50 fps at p75 | rAF probe | M1 |
| Undo or redo of a single move, 1,000 frames | ≤ 16 ms | Performance mark around reducer and render | M1 (AC-03) |
| Snap solve per pointer move, 1,000 frames | ≤ 1 ms at p95 | Engine benchmark | Trend |
| Mount of a first-party module on zoom-in | ≤ 100 ms p95 | Mount marks | Trend |
| Module count mounted at 100% zoom with 1,000 frames | ≤ 40 in viewport plus margin | Mount registry | Trend |
| DOM nodes, 1,000-frame workspace, viewport at 100% | ≤ 25,000 | `document.querySelectorAll('*').length` | Trend |

### 5.3 Load, sync and bindings

| Metric | Target | Method | Gate |
|---|---|---|---|
| Time to first usable canvas, fresh install, reference laptop | ≤ 2.0 s, cached shell ≤ 1.0 s | Navigation timing + first interaction | **M6 (AC-01)** |
| Host initial JS (gzip) | ≤ 300 KB | Build report, CI gate | **M6 (release gate)** |
| Each first-party module chunk (gzip) | ≤ 80 KB | Build report, CI gate | **M6 (release gate)** |
| Binding propagation, select → reading panel | ≤ 100 ms (AC-09) | E2E timing | **M2/M6 (AC-09)** |
| Propagation budget per frame | ≤ 4 ms; overruns logged | Runtime counter | Trend |
| Local write to outbox | ≤ 5 ms | Benchmark | Trend |
| Commit acknowledged by server, 20 commands | ≤ 50 ms at p95 on Pi 5 | Server benchmark | Trend |
| Remote change visible locally | ≤ 500 ms at p95 on LAN | Two-browser E2E | Trend |
| Server frame-move commit durability | ≤ 2 s (WS-04) | E2E with network throttling | **M3 (AC-05)** |

### 5.4 Memory and resources

| Metric | Target | Gate |
|---|---|---|
| Browser tab memory, 20 modules, 12 live iframes, reference laptop | ≤ 350 MB | Trend (blocks M6 only if combined with a Pi failure) |
| Browser tab memory, 100 frames with 40 mounted | ≤ 250 MB | Trend |
| Server RSS, Pi 5, 20 modules and 50 checks | ≤ 250 MB (Node process) | **M6 (R-03 trigger)** |
| Postgres RSS on Pi 5, same load | ≤ 200 MB | **M6 (R-06/UD-03 trigger)** |
| Database size per 10,000 entities (typical notes) | ≤ 50 MB | Trend |
| Server CPU at idle on Pi 5 | ≤ 3% average | Trend |

Gate column: **bold** numbers block the named milestone or release; "Trend" numbers are published on the dashboard and reviewed at milestones but do not fail a release alone. This mapping is the pass/fail rule for the week-19 Pi run.

### 5.5 Why these numbers

- 55 fps is the threshold where drag feels direct; the brief's "excellent motion" requirement is a performance requirement first.
- 100 ms for bindings is the boundary of perceived causation; longer and the link reads as broken.
- 40 mounted modules and 12 live iframes keep the Pi and mid-range phones within memory, which is the self-hoster's real constraint ([12 R-03](12-risks-decisions.md#2-risk-register)).
- The 300 KB host budget is what keeps a Pi-hosted PWA loading quickly over a home network and on a phone over mobile data.

---

## 5.6 Date, timezone and DST property tests

The calendar is the product's hardest correctness surface, and it is tested with properties, not examples:

- **Round trip:** for random `TimeRange {start, end, zone}`, formatting to and parsing from the wire representation is identity.
- **DST boundaries:** for random IANA zones, a time window spanning a spring-forward or fall-back transition has the wall-clock duration the zone says (not the elapsed duration), and `shares-time` windows across two zones agree on the underlying instant.
- **Occurrence expansion:** an `Event` with an RRULE and `exdates` expands to the same occurrence set in both zones when the rule crosses a transition.
- **ICS import:** fixture calendars from major producers (Google, Apple, Outlook) with zoned recurring events import to identical entity data across two imports (idempotence).

These run from week 7 (before the Calendar module) and nightly after M2.

---

## 6. State management tests

- **Reducer purity:** every command reducer is a pure function; property tests assert determinism for identical inputs.
- **Command schemas:** every command type has a schema test with valid and invalid fixtures; a new command without fixtures fails CI.
- **Invariants:** no frame without a live instance; no binding to a trashed instance; `z` and `mobileOrder` unique per canvas (after deferred checks); no cycles in `feeds`.
- **Snapshot equivalence:** applying all commands from an empty document yields the same document as the server snapshot at the same `seq`. The catch-up path uses the persisted `base_revision` ([07 §3.6](07-data-api.md#36-command-log)) to decide whether a replayed command still applies.
- **Entity revisions:** `baseRevision` mismatch yields `stale_revision` and no partial application (batch atomicity test).

---

## 7. Module isolation tests

These cover [06 §11](06-modules-plugins.md#11-error-isolation) and MOD-03, MOD-05, AC-07. Isolation for in-process modules is exercised **through the host-mediated primitives** (`ctx.setTimeout`, `ctx.on`, `ctx.signal`); a module using bare globals is a lint error, so the tests below test the real path.

| ID | Test | Expected |
|---|---|---|
| ISO-01 | First-party render throws | Only that frame shows the error tile; others render |
| ISO-02 | Event handler throws (via `ctx.on`) | Instance degraded; others unaffected |
| ISO-03 | Promise rejects inside a host-mediated async operation | Logged against the instance; no global error |
| ISO-04 | Timer throws repeatedly (via `ctx.setTimeout`) | Crash-loop rule: stop after 3 in 5 min |
| ISO-05 | Sandboxed module hangs (`while(true)`) | Heartbeat timeout; iframe destroyed; "stopped responding" |
| ISO-06 | Sandboxed module allocates until quota | Refused at quota; host unaffected |
| ISO-07 | State migration throws (first-party host path; sandbox reports `migration_failed`) | Read-only instance; backup retained; restore works |
| ISO-08 | Downgrade (stored state version higher) | Not loaded; raw state intact |
| ISO-09 | Plugin disabled | Placeholder with preserved config and state; re-enable restores |
| ISO-10 | Plugin uninstalled | Instances become placeholders; trash keeps state 30 days |
| ISO-11 | Module reads another module's state through any API | Impossible; API surface test asserts no such method |
| ISO-12 | Binding from A to B; A throws; B holds last value | B keeps value and shows stale state from A |
| ISO-13 | 12 iframes live plus one more visible | Oldest offscreen suspended; visible one shows "Pausing to load" only if load exceeds 300 ms |

Fault injection is built into `packages/sdk-testing` so that module authors can run the same tests against their own modules ([06 §13](06-modules-plugins.md#13-developer-experience-for-sdk-contributors)).

---

## 8. Persistence tests

| ID | Test | Expected |
|---|---|---|
| PER-01 | Kill server after command receipt, before commit | No partial batch; client retries; no duplicates |
| PER-02 | Kill server after commit, before response | Retry returns original `seq`s (idempotency) |
| PER-03 | Duplicate command IDs in one batch, and a retry of an acknowledged command in a **different** workspace | Same-workspace retry deduplicated with the original `seq` (never 422); a duplicate id in another workspace does not collide (idempotency is scoped per workspace, [07 §3.6](07-data-api.md#36-command-log)) |
| PER-04 | Offline edits (100 commands), reconnect | All applied once, in order, with correct `seq` |
| PER-05 | Two devices editing one frame | Last writer wins for geometry; conflict notice for delete-vs-edit |
| PER-06 | Reload after commit | Change visible (AC-05) |
| PER-07 | Client behind oldest retained command | Snapshot path taken; no gap |
| PER-08 | Corrupt IndexedDB record | Detected; workspace opens in recovery mode (S14) |
| PER-09 | Migration of database on upgrade | `pg_dump` taken first; migration idempotent; rollback documented and tested |
| PER-10 | Module state migration fixture corpus | Every historical `stateVersion` migrates to current and validates ([06 §10.5](06-modules-plugins.md#105-testing-migrations)) |
| PER-11 | Round trip export → import | Structurally identical (AC-06), 20 fixtures |
| PER-12 | Round trip with data scope | Entities and state identical |
| PER-13 | Trash purge after 30 days, and session idle expiry after 14 days | Rows removed / sessions expired, using an injected clock (`test_clock` on the job runner); no real-time sleeps |

Persistence tests run against Postgres 16 in a container, with `fsync` on, because the data-durability claim depends on it.

---

## 9. Undo and redo tests

- **Property test with a state-driven generator:** commands are drawn from those valid for the *current* document state (never generated blind), invariants are asserted after every step, and shrinking preserves validity. Invalid-generation noise would get the test quarantined within a month; the generator is part of the deliverable, not an afterthought. Sequences of 1–200 undoable commands over random documents; apply all; undo all; assert deep-equal to the initial state at every step (AC-04). Redo all; assert deep-equal to the final state.
- **Inverse correctness:** for each command type, `apply(inverse(apply(s, c)))` equals `s`.
- **Coalescing:** a 40-step drag yields one undo step; a config edit with keystrokes inside 500 ms yields one step.
- **Module state:** reversible module commands undo; non-reversible do not appear in the undo stack and the palette says so.
- **Remote interaction:** a local undo whose target record changed remotely is refused with the message in [05 §4.3](05-architecture.md#43-undo-and-redo); the redo stack is cleared; the refusal is tested.
- **Text fields:** global undo yields to the focused text input (no double undo).
- **Limit:** the 201st step discards the oldest.

---

## 10. Responsive testing

| Viewport | Width × height | Modes tested |
|---|---|---|
| Phone portrait | 390 × 844 | Mobile stack, touch, "Send to…", configuration sheet |
| Phone landscape | 844 × 390 | Stack, reduced chrome |
| Small tablet portrait | 768 × 1024 | Stack or canvas per threshold (≥ 900 px is canvas) |
| Tablet landscape | 1180 × 820 | Canvas with touch targets at 44 px |
| Laptop | 1440 × 900 | Canvas, pointer, keyboard |
| Ultrawide | 3440 × 1440 | Canvas, no layout max-width issues |
| 200% text zoom | 1440 × 900 with root font 200% | No loss of content (WCAG 1.4.4), reflow in frames |

Each viewport runs the smoke journey and the mobile journey. Orientation change mid-session is tested for state preservation.

---

## 11. Large workspace testing

Fixture generator (`packages/test-utils`) produces deterministic workspaces at four sizes:

| Fixture | Canvases | Frames | Entities | Bindings | Use |
|---|---|---|---|---|---|
| S | 3 | 20 | 200 | 10 | Default tests |
| M | 10 | 200 | 2,000 | 100 | Nightly performance |
| L | 20 | 1,000 | 5,000 | 500 | Nightly; pre-release |
| XL | 20 | 2,000 | 20,000 | 1,000 | Weekly; finds the ceilings in [07 §8](07-data-api.md#8-size-and-limit-summary) |

Measured: load time, pan and zoom fps, memory after 10 minutes of scripted use, sync catch-up after 10,000 queued commands, export time, import dry-run time. Results are published on a dashboard in CI artefacts with trends.

---

## 12. End-to-end journeys

Each journey is a Playwright test in both pointer and keyboard variants where the journey involves canvas actions.

| ID | Journey | Covers |
|---|---|---|
| J1 | First run: set up, pick Start here, see five live modules within 60 s | AC-01, S1 |
| J2 | Arrange: enter Edit, move, resize, group, lock, layer, undo all | AC-03, AC-04 |
| J3 | Interop: feed → reading panel; note on project; task with date | AC-09, M2 task |
| J4 | Break a module: a feed URL returns 500; other modules unaffected; retry works | AC-07, MOD-03 |
| J5 | Persist: edit, reload, kill server mid-edit, restart, confirm | AC-05 |
| J6 | Export, delete workspace, import; structures identical | AC-06, WS-05 |
| J7 | Install a fixture plugin; deny network; module reports feature off | AC-11, AC-08 |
| J8 | Mobile: reorder stack, send a task to a project without drag | AC-12 |
| J9 | Share link opened in a private window: read-only summaries, no module state or entity data | WS-07, SEC-56 |
| J10 | Keyboard-only: complete J2 and J3 without a mouse | AC-03, AC-10 |
| J11 | PWA update: a new app version is available mid-session | "New version available" prompt appears; nothing reloads mid-session; reload applies it |

Test data is created through the API, not through the UI, except in the journey under test.

---

## 13. CI gates

| Stage | Runs | Blocks merge |
|---|---|---|
| PR fast | Lint, typecheck, unit, component, property (fixed seeds), integration against Postgres, bundle size, contrast, token lint, import boundaries | Yes |
| PR browser | Smoke E2E (J1 short, J2 pointer, J10 keyboard subset) on Chromium; visual snapshots for changed components; axe on changed screens | Yes |
| PR security | Security suite unit and integration parts; secret-scan; dependency review | Yes |
| Nightly | Full E2E on Chromium, Firefox, WebKit; performance suite on CI runner; L fixtures; chaos (random kills, network drops); property tests with 10,000 cases; DST property suite; XSS corpus | Opens an issue on failure; does not block merge |
| Weekly | XL fixtures; accessibility manual session; SBOM and vulnerability review | Opens an issue |
| Pre-release | Full matrix; Pi performance (gated numbers in §5.2–5.4); Docker multi-arch smoke on amd64 and arm64; upgrade test from the previous release with a populated database; restore test from backup | Blocks release |

Flaky tests: a test failing intermittently is quarantined within 48 hours with an owner and a deadline. A quarantined test is not counted toward any gate, and the quarantine list is reviewed at each milestone.

---

## 14. Test data and secrets in tests

- No real credentials in fixtures. Fixture secrets are obviously fake (`test-token-…`) and the fixture scanner fails on anything matching common token formats.
- No live third-party calls in CI. Feeds, weather and check targets are served by a local fixture server that can simulate 200, 404, 500, slow responses, redirects, oversize bodies and private addresses.
- Tests never write to a developer's real workspace; the test harness creates and deletes its own.
