# 09 — Development Roadmap

Deliverable 13. A 22-week build, with two weeks of contingency inside the 24-week ceiling. The plan is written for a small team with AI coding agents doing bounded work under review. Stated assumptions are in §1; if they do not hold, §8 says how the dates move.

---

## 1. Assumptions

| Assumption | Value | If false |
|---|---|---|
| Human engineering capacity | 2 senior engineers full-time (one owns the engine and runtime, one owns backend, persistence and sync); shared ownership of the UI | One engineer: about 36 weeks. Drop P1 items from scope before extending dates |
| Design capacity | 1 designer at 50%, from week 0 to week 6; then 25% for reviews and the design system through week 16 | Design falls behind: tokens and states slip, and the engineers guess at visuals (a known failure mode) |
| Product capacity | Founder/PM at 50%, owning decisions in [12 §3](12-risks-decisions.md#3-unresolved-decisions) | Decisions queue; roadmap gates slip |
| AI agents | Used for bounded tasks: first-party modules after the SDK is stable, tests, fixtures, documentation, migrations of known shape, token and component scaffolding | Agent output is never merged without human review of engine, security, migration and sync code |
| Environment | Monorepo, CI with Playwright and a reference Pi 5 runner for performance | No Pi runner: performance gates run on a laptop and the Pi check moves to Milestone 6 |
| Scope | MVP as defined in [02 §7](02-prd.md#7-mvp-scope-and-acceptance-criteria) | Any new P0 item is a roadmap change logged in [12](12-risks-decisions.md) |

---

## 2. Phases at a glance

| Week | Phase | Main output |
|---|---|---|
| 0 | Decisions | ADRs 0001–0017 accepted; product name cleared; font licence confirmed |
| 1–3 | **Foundation and design system** | Repo, CI, tokens, primitives, S1 and S3 prototype, engine spike |
| 3–8 | **Canvas engine** | Camera, selection, move and resize, snapping, groups, layering, lock, undo, keyboard, touch, outline |
| 3–10 | **Module architecture** | SDK v0 then v1, in-process runtime, error isolation, state store, command bus, bindings |
| 5–12 | **Persistence and sync** | Postgres schema, command endpoint, WebSocket feed, outbox, IndexedDB, PWA shell |
| 5–17 | **Initial built-in modules** | Nine P0 modules plus Start here, built against the SDK |
| 9–10 | **Interop gate (Milestone 2)** | Clickable and working build tested with eight users |
| 11–16 | **Workspace features** | Templates, duplication, layout, mobile stack, share link, trash |
| 13–15 | **Import and export** | Bundle format, validation, dry run, round-trip tests |
| 10–19 | **Plugin support** | Sandbox, RPC, proxy, grants, secrets, validator, test harness |
| 17–19 | **Community templates groundwork** | Template format, gallery, save-as-template, contribution path |
| 19–22 | **Hardening and public release** | Performance on Pi, accessibility audit, security review, docs, release candidate, 1.0 |

Contingency: weeks 23–24, used only if a gate fails and is re-planned.

---

## 3. Week-by-week plan

### Week 0 — Decisions

Owned by the product lead with engineers.

- Accept ADRs 0001–0017 from [05 §11](05-architecture.md#11-architecture-decision-records-adrs-to-write-first) (0015–0017 are the library ADRs that make the dependency gate satisfiable on day one).
- Clear the product name (see [12 R-09](12-risks-decisions.md#2-risk-register)).
- Confirm the typeface licence ([12 UD-02](12-risks-decisions.md#3-unresolved-decisions)).
- Agree the test environment and the Pi reference runner.

**Verify:** the decision log has an entry and owner for each ADR; the name check is recorded.

### Weeks 1–3 — Foundation and design system

- Monorepo (pnpm workspaces), TypeScript strict, lint boundary rules from [05 §9](05-architecture.md#9-repository-layout), CI (lint, types, unit, Playwright smoke), Docker build skeleton.
- Tokens file, generated CSS, contrast check, Tailwind `@theme` mapping ([04 §2](04-design-system.md#2-token-architecture)).
- Primitives in `packages/ui`: Button, Menu, Sheet, Tabs, Field, Toggle, Tooltip, StatusDot, Skeleton, EmptyState, ErrorState, Palette shell.
- Clickable prototype of S1, S3 (Use and Edit), S4 and the mobile stack ([04 §14](04-design-system.md#14-design-deliverables-before-milestone-1)).
- **Engine spike (time-boxed to week 3):** camera transform, 100 static frames, pan and zoom, pointer-driven drag of one frame, measured on the reference laptop. **The spike is widened to include the two risks it previously did not exercise:** a scripted mount/unmount churn loop (simulating LOD transitions while panning) and one host-rendered stub module per frame, so the 100-frame number includes real module subtrees rather than empty divs. (Headless third-party iframes are exercised later, in the week 10–12 sandbox spike; that residual risk is accepted in writing, not hidden.)

**Verify:** CI green on an empty feature; contrast check passes; spike numbers recorded against [10 §5](10-testing-performance.md#5-performance-budgets).

### Weeks 3–8 — Canvas engine

- Week 3–4: camera, coordinate spaces, spatial index, interaction state machine with unit tests that need no DOM ([05 §3](05-architecture.md#3-engine-architecture)).
- Week 4–5: move, resize, snapping solver (property-tested), grid, Alt bypass, snap guides on the SVG layer.
- Week 5–6: selection (click, marquee, Shift, Cmd), groups, layering, lock, Use and Edit modes.
- Week 6–7: undo and redo through the command reducer with inverses; property tests for AC-04 (state-driven generator per [10 §9](10-testing-performance.md#9-undo-and-redo-tests)).
- Week 7–8: keyboard operation for every canvas action ([03 §3.6](03-ux-interaction.md#36-keyboard-map)), touch gestures, Outline view, LOD rules ([03 §2.5](03-ux-interaction.md#25-zoom-levels-and-level-of-detail)), the DST property suite ([10 §5.6](10-testing-performance.md#56-date-timezone-and-dst-property-tests)).

**Verify:** **Milestone 1 (week 4)** exit criteria in §4 below; then AC-02, AC-03 and AC-04 by week 8.

### Weeks 3–10 — Module architecture

- Week 3–4: SDK v0 shape (`defineModule`, context, state store, ports, host-mediated primitives) agreed with two sample modules; ADR 0006 accepted.
- Week 4–6: in-process runtime: lifecycle (§4 of [06](06-modules-plugins.md#4-lifecycle)), error boundary per frame, watchdog, suspend and resume for offscreen frames, `missing module` placeholders.
- Week 6–8: command bus end to end (validation, authorisation, reducer, outbox), entity store, entity commands.
- Week 8–10: bindings: five kinds, compatibility checks with reasons, cycle detection, propagation budget, inspector, "Link to…" and "Send to…".

**Verify:** AC-07 fault-injection suite green (through the SDK primitives, [10 §7](10-testing-performance.md#7-module-isolation-tests)); AC-09 binding propagation under 100 ms.

### Weeks 5–12 — Persistence and sync

- Week 5–6: Postgres schema from [07 §3](07-data-api.md#3-schema-ddl), Drizzle models, migration runner with automatic `pg_dump`.
- Week 6–8: command endpoint (atomic batch, per-workspace idempotency, `baseRevision` persisted), snapshot endpoint, auth (setup, login, sessions, CSRF).
- Week 8–10: WebSocket change feed, outbox, IndexedDB store (Dexie), reconnect and backoff, multi-tab `BroadcastChannel`.
- Week 10–12: offline behaviour end to end, service worker and app-shell precache, "New version" prompt, sync conflict sheet (S14).

**Verify:** AC-05 (kill the server mid-session, no loss); persistence suite in [10 §8](10-testing-performance.md#8-persistence-tests) green.

### Weeks 5–17 — First-party modules

Nine P0 modules and the Start here card, each built on the SDK, each passing the module checklist ([04 §14](04-design-system.md#14-design-deliverables-before-milestone-1)):

| Order | Module | Weeks | Why this order |
|---|---|---|---|
| 1 | Tasks | 5–7 | Simplest entity owner; proves the command bus and `drops-to` |
| 2 | Notes | 6–8 | Proves `refs` and the editor's own undo, a known hard case |
| 3 | Calendar | 7–9 | Proves `shares-time` and date handling |
| 4 | Feed reader and Reading panel | 9–11 | Proves `feeds`, proxy, sanitiser; first real network path |
| 5 | Project hub | 10–12 | Proves `scopes` |
| 6 | Server status | 11–13 | Proves check targets and the private-address exception |
| 7 | Weather | 12–13 | Proves the proxy with cache and attribution |
| 8 | Chart | 13–14 | Proves `EntityList`, the TimeRange x-axis input and `shares-time` on data |
| 9 | Start here card | 14–15 | Built last from the real modules |

(Weather, Chart and Start here each moved one week earlier than the first draft, so all nine finish by week 15 and M4 at week 16 certifies a complete set. Agent throughput lands mostly in this lane, per §6.)

Each module ships with: config schema, state schema and fixtures, summary and glyph renders, all states in [04 §9](04-design-system.md#9-module-design-standards), keymap, "Send to…" actions, and a test file.

**Verify:** each module's tests and axe scan green; the sample workspace in [10 §11](10-testing-performance.md#11-large-workspace-testing) loads.

### Week 9–10 — Milestone 2: the interop gate

Run with eight testers (self-hosters and project-heavy users) on a working build of Tasks, Notes, Calendar, Feed, Reading panel and Project hub. Task: "Read an article, put a note about it on this week's project, and add a task with a date." Pass rule in [02 §6](02-prd.md#6-success-metrics).

**The gate is quantitative; the qualitative signal is recorded, not decisive.** Pass = median ≤ 30 s and 4/4 consecutive completions by ≥ 6 of 8 testers. The unprompted "oh, that's what this is for" moment in ≥ 5 of 8 sessions is recorded as a headline finding, reported to the product lead, and weighed in the re-scope decision — it does not by itself flip a pass to a fail or a fail to a pass.

**Outcome:** pass, continue; partial pass, re-scope the interaction (not the architecture) for two weeks; fail, the decision goes to [12 §4](12-risks-decisions.md#4-kill-and-continue-criteria). Whatever the outcome, a **second wave of 8–12 testers** runs on the fixed or re-scoped build before 1.0 (weeks 17–18), because eight is the minimum for the product's central bet, not the target.

### Weeks 11–16 — Workspace features

- Templates: built-in set from [04 §10](04-design-system.md#10-workspace-templates-visual), template gallery S2, Start here as the default.
- Duplication, trash and restore (30 days), workspace switcher S9.
- Mobile stack projection and reorder ([03 §8](03-ux-interaction.md#8-mobile)); "Send to…" on touch.
- Share link: S12, snapshot endpoint, view-only summary rendering.
- Appearance settings: glaze, ground, radius, density, stripe.

**Verify:** AC-12 at phone viewport; the coarse mobile performance trend is measured here (M4); share link leaks nothing from [08 §13.4](08-security.md#134-shares).

### Weeks 13–15 — Import and export

- Bundle writer and reader from [07 §4](07-data-api.md#4-the-workspace-bundle-mosaicworkspace1); JCS canonicalisation; integrity hash.
- Validation pipeline in order, dry-run summary, placeholders for missing plugins.
- Structure and data scopes with the personal-data warning.

**Verify:** AC-06 round trip on 20 fixtures; the import hostile-bundle tests in [10 §3](10-testing-performance.md#3-security-tests).

### Weeks 10–19 — Plugin support

The longest-risk stream, which is why it starts in week 10 with a spike, not at the end.

- Week 10–12 (spike): sandbox origin, headless iframe, nonce handshake and port transfer, RPC envelope and checks, one fixture plugin calling `entities.read` without a grant. Verify on Chromium, Firefox and Safari (ADR 0006 and [08 §4](08-security.md#4-sandbox-specification)).
- Week 12–14: proxy with the full policy ([08 §6](08-security.md#6-network-access)), deny-list, DNS pinning, redirect checks, secrets binding ([08 §5](08-security.md#5-secrets-and-credentials)).
- Week 14–16: install flow from URL and file, preview, grants, capability diff, integrity hash, enable, disable, uninstall ([06 §4](06-modules-plugins.md#4-lifecycle)).
- Week 16–18: validator CLI, mock host, test harness, developer quickstart; resource limits ([08 §10](08-security.md#10-resource-limits)).
- Week 18–19: security test suite complete (AC-08, AC-11) and an external review of the sandbox and proxy if budget allows (see §7).

**Verify:** AC-08 and AC-11 green on all three browsers.

### Weeks 17–19 — Community templates groundwork

- Template file format frozen (`mosaic.workspace/1`, `source: community` marker).
- Save as template, template import from file, template preview.
- Contribution path for templates: a repository with a template checker and PR template ([11 §6](11-deployment-opensource.md#6-template-sharing)).
- Second-wave usability sessions (M2 follow-up) run in this window.

**Verify:** a template saved on one instance imports cleanly on a fresh one.

### Weeks 19–22 — Hardening and public release

- Performance on the Pi 5 with 20 modules and 50 checks ([10 §5](10-testing-performance.md#5-performance-budgets)); fix the top three hotspots. The gated numbers ([10 §5.2–5.4](10-testing-performance.md#5-performance-budgets), "Gate" column) are the pass/fail rule for this run.
- Accessibility audit: axe on every screen in both themes; keyboard-only run of J1–J11; screen-reader pass with NVDA and VoiceOver on the core flow; the named WCAG 2.2 checks axe does not catch.
- Security review of the sandbox, proxy and auth ([10 §3](10-testing-performance.md#3-security-tests)); findings fixed or accepted in writing.
- Docs: quickstart, self-host guide, backup and restore, plugin developer quickstart, "what you cannot do" page ([06 §13](06-modules-plugins.md#13-developer-experience-for-sdk-contributors)).
- Release candidate at week 20, two-week public beta, then 1.0 at week 22.

**Verify:** the Milestone 6 exit criteria in §4.

---

## 4. Milestones and exit criteria

| Milestone | Week | Exit criteria |
|---|---|---|
| **M0 Decisions** | 0 | ADRs accepted; name cleared; font licence confirmed |
| **M1 Engine spike** | 4 | 100 frames (with mounted stub modules and LOD-churn loop): pan and zoom ≥ 55 fps at p75 on reference laptop; one-frame drag ≥ 55 fps; undo property test passes on move and resize; if not, the rendering approach is re-decided before week 5 (this is the main technical kill point) |
| **M2 Interop gate** | 10 | Quantitative pass rule in [02 §6](02-prd.md#6-success-metrics) met on the build (median ≤ 30 s; 4/4 × ≥ 6 of 8); the qualitative finding recorded either way |
| **M3 Persistence** | 12 | AC-05 green; sync suite green; outbox idempotency test green; two-tab and two-device manual test passes |
| **M4 Workspace complete** | 16 | Templates, trash, share link, mobile stack; all nine P0 modules done by week 15; AC-10 and AC-12 green for host and first-party modules; coarse mobile performance trend published |
| **M5 Portability and plugins** | 19 | AC-06 green; AC-08 and AC-11 green on three browsers; security suite complete |
| **M6 Release** | 22 | All P0 acceptance criteria AC-01 to AC-12 green; Pi performance met or waived in writing (gated numbers only); no open critical or high security findings; docs complete; release candidate beta-tested for two weeks |

A milestone is met when its criteria are demonstrated in CI or in a recorded session, not when the work is merged.

---

## 5. Dependencies

```
Foundation ──► Engine ──► Module runtime ──► First-party modules ──► M2 gate
   │              │             │                    │
   │              └──► Undo ◄───┘                    ▼
   └──► Persistence ◄── Command bus ──────────► Workspace features ──► Import/export
                                                    │
                       Module runtime ──► Plugin sandbox spike ──► Plugin support ──► M5
                                                    │
                                      Templates groundwork ──► M6
```

Hard dependencies:
- Command bus before any persistence work (every write goes through it).
- Engine geometry and undo before bindings (bindings are commands).
- SDK v0 frozen before first-party modules; SDK v1 frozen at M2, because the first-party modules are its test.
- Proxy before Feed reader and Weather (first real network path).
- Plugin sandbox spike before first-party modules are finalised, so the SDK is shaped by a runtime that can actually be sandboxed. This is the most important sequencing decision in the plan.

Soft dependencies: mobile stack depends on the canvas document being stable; share link depends on snapshot endpoint.

---

## 6. Parallel lanes

| Lane | Owner | Weeks active |
|---|---|---|
| A — Engine and interaction | Engineer 1 | 1–8, then support and hardening |
| B — Runtime, SDK, bindings | Engineer 1 (A and B overlap weeks 3–8; A holds the engine spike and geometry, B starts after the SDK shape is agreed in week 4) | 4–10, then plugin support |
| C — Backend, persistence, auth, proxy | Engineer 2 | 5–14, then import/export and plugin proxy |
| D — Design system and states | Designer | 1–6, then reviews to 16 |
| E — First-party modules | Both, with agents on bounded modules | 5–15 |
| F — Docs and SDK documentation | Product lead, with agents drafting | 8–22 |
| G — Security and performance | Both, rotating | 10–22 |

Lane E is where agents add the most throughput, because each module is a bounded application against a stable SDK. Lanes A, B, C and G are where human review is non-negotiable.

**Load reality check:** the lane table shows concurrent work, not concurrent people. From week 10 the active streams are C, E, the plugin spike and G on two engineers; the expectation is that C and E are primary and G is rotating review time, not a third full lane. If a week's plan shows more than two primary streams on either engineer, scope moves between lanes rather than hours being invented.

---

## 7. Staffing sensitivity and external reviews

- The critical path runs through engine and runtime (Engineer 1). If Engineer 1 is unavailable for more than two weeks, plugin support moves to weeks 22–24 and is cut back to URL install only.
- An external security review of the sandbox and proxy costs real money and time. It is recommended before M5, and the schedule holds only if it is booked by week 12.
- An external accessibility review is recommended at M4; internal audit is the minimum.

---

## 8. Scope cut lines

If the schedule slips, cut in this order. Nothing below the line is cut.

| Cut first | Effect |
|---|---|
| 1. Chart module | Start here loses one tile; the Home lab template swaps it for a Server status summary |
| 2. Weather module | Start here loses one tile |
| 3. Canvas tabs beyond three | Limits canvases per workspace to three in 1.0 |
| 4. Duplicate with state | Duplicate copies layout only |
| 5. Mobile reorder | Mobile shows stack in creation order; reorder in 1.1 |
| 6. Plugin install from file | URL install only |
| 7. Import data scope | Structure-only export and import |

Never cut: undo, the Outline view, "Send to…" and "Link to…", error isolation, the sandbox and grants (if plugins ship at all), the bundle structure round trip, accessibility of the host. These are the product's claims; cutting them breaks the claims rather than the scope.

Cut lines are triggered by a milestone result, and the product lead decides; a gate failure at M1, M2 or M5 names the cut in the same decision as the re-plan.

If the plugin sandbox cannot pass AC-08 on all three browsers by week 19, plugin support ships in 1.0 as **disabled, with the runtime present behind a flag**, and the feature is announced in 1.1. Shipping a plugin system that fails its security tests is not an option.

---

## 9. Timeline risks

Summarised here; full register in [12](12-risks-decisions.md#2-risk-register).

- **Engine complexity** (groups, snapping, touch, and undo interacting). The spike and the state machine design are the mitigations; the M1 gate is the check.
- **Bindings UX** may need more than two weeks of iteration after M2. Two weeks of contingency are reserved for this.
- **Sync correctness** tends to take longer than planned. Persistence starts early for that reason.
- **Safari** quirks in touch, storage and PWA behaviour. Safari is tested from week 3, not at the end.
- **Plugin sandbox** unknowns on Safari and Firefox. Spike in weeks 10–12.

---

## 10. What "done" means for 1.0

The product matches [02 §7](02-prd.md#7-mvp-scope-and-acceptance-criteria): AC-01 to AC-12 pass; the Pi performance target is met or formally waived; the self-host install succeeds for at least 90% of testers in under 15 minutes ([02 §6](02-prd.md#6-success-metrics)); the documentation lets a third party write and install a module without asking the maintainers.
