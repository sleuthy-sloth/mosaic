# 12 — Risks, Decisions and Kill Criteria

Deliverable 17. This is the document that is most likely to change after week 4. It records what could go wrong, what would make the project stop or change course, and which decisions are still open, with owners and deadlines.

Likelihood and impact are rated H, M, L. Owners are roles, not people; the project's maintainers assign names.

---

## 1. Summary

The three risks that matter most, in order:

1. **The product premise may not hold.** Users may want either a dashboard or a canvas, not a live canvas of applications. The evidence in [01](01-vision-market.md) supports the gap but cannot prove demand. This is tested at Milestone 2, and re-tested on a second wave before 1.0, not assumed.
2. **The canvas engine may cost more than planned**, and its interactions (groups, snapping, touch, undo together) interact badly. Tested at Milestone 1.
3. **Plugin security may not be achievable to the standard promised** on every browser. Tested by the spike in weeks 10–12 and the security gate at week 19.

Everything else in the register is serious but has a known mitigation.

---

## 2. Risk register

| ID | Risk | L | I | Mitigation | Early signal | Owner |
|---|---|---|---|---|---|---|
| R-01 | **Product premise fails:** the canvas-of-live-apps is not what users want; they choose a dashboard or a whiteboard | M | H | M2 interop gate (quantitative rule); first-run template that is good without the canvas; second-wave usability sessions before 1.0; acceptance that the product may be re-scoped to a dashboard with bindings, or stopped | Testers complete the M2 task without prompting but say "I'd just use a dashboard" | Product lead |
| R-02 | **Engine complexity** overruns: groups, snapping, touch and undo interact | H | H | Pure state machine tested without DOM; time-boxed widened spike (stub modules + LOD churn); M1 gate; cut lines in [09 §8](09-roadmap.md#8-scope-cut-lines) | M1 slips past week 4; undo property tests need special cases | Engineer, runtime and engine |
| R-03 | **Memory on a Pi or a mid-range phone** with many modules | M | H | LOD and unmounting; 12 live iframes; headless sandbox ([08 §4.3](08-security.md#43-the-iframe)); budgets in [10 §5](10-testing-performance.md#5-performance-budgets). **If R-03 and R-06 both fire, R-03 is checked first** (module runtime changes are cheaper than a database swap) | Pi RSS above 250 MB with 20 modules in nightly runs | Engineer, runtime |
| R-04 | **Plugin ecosystem supply:** nobody writes plugins; the SDK is unused | H | M | First-party modules are plugins internally; SDK published only after ten modules; plugin support is not the basis of the 1.0 marketing | Zero third-party installs 60 days after 1.0; no SDK questions | Product lead |
| R-05 | **Sandbox CPU containment** is weaker than stated on some browsers (a loop freezes the tab until the watchdog removes the iframe) | M | M | Watchdog and iframe destruction; heartbeat tolerance verified per browser ([10 SEC-12](10-testing-performance.md#31-sandbox-and-isolation)); disclosure in [08 §10](08-security.md#10-resource-limits); review gate; plugin support can ship disabled ([09 §8](09-roadmap.md#8-scope-cut-lines)) | Watchdog firing more than once per week in dogfood | Engineer, runtime |
| R-06 | **Postgres is too heavy** for self-hosters on small hardware | M | M | Measured on Pi 5 in week 19; UD-03 reopens SQLite if the target is missed (re-examined at M6, see §3) | Testers abandon install at the database step | Engineer, backend |
| R-07 | **Scaled iframes in Safari** under the camera transform | L | M | Third-party iframes are headless, so nothing is scaled; the remaining risk is host-rendered content under zoom (first-party module text and scroll containers), covered by the Safari matrix | Visual defect in host-rendered content under zoom on WebKit | Engineer, engine |
| R-08 | **Safari and iOS storage behaviour** affects offline data for non-installed web apps | M | M | Installed PWA is the documented path; server copy is authoritative; local copy is recoverable from server snapshot; test on current iOS before M3. Historically, Safari has evicted script-writable storage after periods of non-use; the current behaviour must be verified, not assumed | Data reported missing after inactivity on iOS | Engineer, backend |
| R-09 | **Name conflict:** "Mosaic" is common; a trademark or package-name conflict forces a rename late | H | M | Clearance search in week 0, before any public artefact; the name is a placeholder in the repository until cleared | Clearance search finds a conflicting software product in the same category | Product lead |
| R-10 | **Font licence** (Geist) changes or is misread | L | L | Confirm OFL status in week 0; Inter is the fallback ([04 §1.3](04-design-system.md#13-fonts)) | Licence text differs from expectation | Designer |
| R-11 | **Upstream terms** for weather and feed providers prohibit or restrict this use | M | M | Check terms before M4; choose providers with free non-commercial and self-host terms; attribution built in; provider is swappable behind the proxy | Terms prohibit self-hosted redistribution or caching | Product lead |
| R-12 | **Agent-generated code quality** degrades correctness or security | M | H | Human review for engine, runtime, proxy, sandbox, auth, migrations and sync; security tests required in the same PR; agents do bounded tasks only ([09 §1](09-roadmap.md#1-assumptions)) | Rising defect rate in agent PRs; security tests skipped | Product lead, reviewers |
| R-13 | **Scope creep** from community requests and the brief's long list | H | M | Non-goals in [02 §2](02-prd.md#2-goals-and-non-goals); every new P0 is a logged decision; P1 and P2 are kept visible but closed | P0 list grows after week 8 | Product lead |
| R-14 | **Financial or credential modules** requested early, creating a security product | M | H | Deferred to v2 with conditions ([08 §9](08-security.md#9-the-financial-and-credential-module-problem)); no bank connections in any v1 release | Feature requests, issues or community plugins touching accounts | Product lead |
| R-15 | **Library versions drift** from the stack in [05 §1](05-architecture.md#1-summary-of-decisions) | H | L | Versions are verified at the ADR for each library, not assumed from this document; the document names libraries, not pinned versions. Standing rule: any document that pins a version must cite the ADR that verified it | An ADR finds a library unmaintained or relicensed | Engineers |
| R-16 | **Sync correctness** bugs lose or duplicate edits | M | H | Idempotent command IDs scoped per workspace; atomic batches; persistence suite; chaos tests nightly; M3 gate | Any reported lost edit, however rare | Engineer, backend |
| R-17 | **SSRF or LAN exposure** through a self-hosted instance | M | H | Proxy policy ([08 §6](08-security.md#6-network-access)); plugins denied private addresses; docs recommend private networks; rate limits | Any test in SEC-25 to SEC-37 failing; reports of scanning | Engineer, security |
| R-18 | **Dependency relicensing or gating**, as happened with tldraw | M | H | Dependency licence policy ([11 §3.3](11-deployment-opensource.md#33-dependency-licence-policy)); CI licence scan; prefer MIT and Apache; no hard dependency on a single vendor for the engine | Licence change announced by any dependency | Engineers |
| R-19 | **Canvas inaccessibility** despite the Outline view | M | H | Outline is the accessible canvas (D12); keyboard parity; NVDA and VoiceOver sessions at milestones; keyboard-only journey runs J1–J11 weekly from M4 | Screen-reader users unable to complete J10; any J10 failure in the weekly keyboard run | Designer, engineer |
| R-20 | **View-tree vocabulary too limiting** for community modules, reducing the ecosystem | M | M | Vocabulary extended by minor SDK releases; "what you cannot do" page is honest; first-party modules can cover gaps | Authors cite missing components as blocker in first three requests | Product lead |
| R-21 | **Sole-maintainer risk** and bus factor | H | H | Two engineers from week 1; documentation in repository; ADRs for decisions; agent rules in [AGENTS.md](../AGENTS.md) | One person holds the only context for engine or runtime | Product lead |
| R-22 | **Single-user product underestimated:** owners want sharing from day one | M | M | Read-only share link in 1.0 (summaries, no data); multi-user is P2 with a shape that allows it ([05 §6.2](05-architecture.md#62-conflicts)) | Repeated requests for editing collaborators in the first 60 days | Product lead |
| R-23 | **Credential loss:** the secret key is lost or not backed up | M | M | Installer reminder; documentation; bundles without secrets still restore | Support requests after disk failure | Documentation |
| R-24 | **Mobile expectations** exceed the stack projection | M | M | Stack is an explicit product decision ([01 §5 D](01-vision-market.md#5-attacking-the-concept)); tested with phone users at M4 | Testers try to draw on the canvas on the phone and cannot | Designer |

---

## 3. Unresolved decisions

Each has an owner role and a week by which it must be decided. A decision is recorded as an ADR or a decision-log entry with its reasons.

| ID | Question | Options | Leaning | Decide by | Owner |
|---|---|---|---|---|---|
| UD-01 | Final product name | Keep "Mosaic" if clear; otherwise rename before week 2 | Rename if conflict found | Week 0 | Product lead |
| UD-02 | Typeface: Geist or Inter | Geist (OFL) with licence confirmed; Inter (OFL) | Geist if licence confirmed, else Inter | Week 2 | Designer |
| UD-03 | Add SQLite as an alternative for single-user installs | Postgres only; Postgres plus SQLite build | Postgres only; **decided provisionally at week 8 with M3 data; re-examined at M6** (week 22) if the Pi memory target is missed — not reopened silently, only by a logged decision | Week 8, provisional; M6 review | Engineer, backend |
| UD-04 | Remote HTML sanitiser library | Choose by ADR against the allowlist requirement in [08 §12](08-security.md#12-hostile-content) | Choose the one with the smallest allowlist surface and active maintenance | Week 6 | Engineer, security |
| UD-05 | Self-host default when no sandbox hostname is configured | Third-party disabled (current); allow same-host sandbox with a warning | Disabled; the same-host option is not offered because it defeats cookie isolation | Week 8 | Engineer, security |
| UD-06 | Behaviour of undo for remotely changed records | Refuse (current, [05 §4.3](05-architecture.md#43-undo-and-redo)); merge; last-writer | Refuse, with the message; revisit after M3 data | Week 10 | Engineer, engine |
| UD-07 | DCO or CLA for contributions | DCO (current); CLA | DCO now; **the v2 hosted tier will be AGPL too** — a proprietary hosted tier is not available without relicensing, and the CLA decision is made *before* the hosted tier, not "before external contributors merge in volume", because by then it is too late | Before any v2 hosted-tier work starts | Product lead, Steering |
| UD-08 | Default `allow_private` for Server status targets | Off with explicit enable per target (current); on for LAN-looking addresses | Off; the owner enables per target, with the label "On your network" | Week 9 | Product lead, security |
| UD-09 | Mobile geometry: reorder only, or resize within the stack | Reorder only (current, [03 §8](03-ux-interaction.md#8-mobile)); reorder and height | Reorder only for 1.0 | Week 14 usability data | Designer |
| UD-10 | Whether `entity_links` is stored or derived | Stored (current lean, [07 §9](07-data-api.md#9-open-data-questions)); derived from data | Stored (now carries `workspace_id`) | Week 10 | Engineer, backend |
| UD-11 | Command payload compaction after 90 days | Snapshot job; keep all | Snapshot job | Week 16 | Engineer, backend |
| UD-12 | Telemetry | None (current); opt-in crash reports | None in 1.0; opt-in crash export as a local file only | Week 0, confirmed in release docs | Product lead |
| UD-13 | Hosted tier timing and shape | Not in year one (current); a managed instance in v2 | Defer; do not design v1 around it beyond the constraints in [11 §2.7](11-deployment-opensource.md#27-platform-notes) | Week 22 | Product lead |
| UD-14 | Sandbox origin implementation: separate domain requirement for self-hosters | Require two hostnames (current); allow a subdomain with reduced guarantees | Two hostnames; **enforced at boot and in the installer** ([08 §4.2](08-security.md#42-origin)) | Week 12 | Engineer, security |
| UD-15 | Chart module view-tree fidelity | Native chart component in vocabulary; image charts | Native component; reviewed against [08 §4.6](08-security.md#46-view-tree-validation) | Week 14 | Engineer, modules |
| UD-16 | Whether to use a server-side job runner library or Postgres-backed queue | Postgres `SKIP LOCKED` (current, [05 §8.1](05-architecture.md#81-services-in-one-process-v1)); library | Postgres queue | Week 6 | Engineer, backend |
| UD-17 | Distroless or slim runtime image | Measure on Pi during week 19 | Decide on measurement | Week 19 | Engineer, release |

---

## 4. Kill and continue criteria

These are stated in advance so that a failing gate leads to a decision, not to a rationalisation.

### 4.1 Milestone 1 — engine spike (week 4)

| Result | Action |
|---|---|
| Pan and zoom ≥ 55 fps p75 at 100 frames (with mounted stub modules and LOD churn); undo property test passes | Continue |
| Frame rate between 40 and 55 fps | Continue with a two-week engine performance sprint; re-check at week 6 |
| Frame rate below 40 fps at 100 frames with the DOM approach | Stop the DOM approach and re-decide the rendering architecture before week 5. Options: reduce per-frame DOM work with `content-visibility` and tighter LOD; or reconsider the whole premise, since the core claim is live DOM modules |

### 4.2 Milestone 2 — interop gate (week 10)

| Result | Action |
|---|---|
| Quantitative pass rule met (median ≤ 30 s; 4/4 consecutive by ≥ 6 of 8) and the "that's what it's for" finding recorded | Continue to 1.0 as planned |
| Task completes within the rule but testers say they would use a dashboard instead | **Re-scope:** ship the product as a dashboard with bindings and live modules, drop the free canvas emphasis (keep Use mode; de-emphasise Edit), and re-run the gate in four weeks |
| Task fails the rule for most testers, root cause is interaction | Two-week interaction re-design, then re-test; the architecture is not changed |
| Task fails and the root cause is the model (bindings do not explain themselves; users cannot predict what will happen) | Simplify the interop model (fewer connection kinds, more shared entities); re-test at week 14 |
| Testers are indifferent to the whole product | **Stop** the public build; keep the engine and runtime as a library for a narrower product, and say so publicly |

In every non-stop outcome, a second wave of 8–12 testers validates the fix before 1.0 ([09 §3](09-roadmap.md#910--milestone-2-the-interop-gate)).

### 4.3 Milestone 5 — plugin security (week 19)

| Result | Action |
|---|---|
| AC-08 and AC-11 pass on three browsers; no open critical findings | Ship plugin support in 1.0 |
| Passes on two browsers; third browser cannot complete the handshake verification | Ship third-party disabled on the third browser, with the message; ship 1.0 |
| Critical sandbox escape found and not fixable within two weeks | Plugin support ships disabled behind a flag; announced for 1.1 with the fix; no 1.0 claim about third-party isolation |

Under no circumstances does 1.0 ship a plugin system that is known to fail AC-08.

### 4.4 Milestone 6 — release (week 22)

| Result | Action |
|---|---|
| All P0 acceptance criteria green; Pi performance met or waived in writing | Release 1.0 |
| Pi performance missed by a small margin | Waive with a published number and a 1.1 target |
| Pi performance missed badly | Ship with a documented maximum of 10 modules on Pi; reopen UD-03 (SQLite) by logged decision |

### 4.5 Standing kill criteria, reviewed monthly

The project stops or pivots if any of these hold for two consecutive months after 1.0:

- **Ecosystem stall, measured without telemetry:** fewer than five unsolicited external contributors (issues, PRs or templates of substance) **and** fewer than ten distinct third-party or community template installs reported in the support channel. Instance counts from Docker pulls and opt-in surveys are *signals for discussion*, not triggers: they cannot be measured honestly under UD-12, so the trigger is what can be.
- Security findings of critical severity more than twice in a quarter.
- The maintainers cannot keep the Milestone 6 test suite green in the nightly runs for four weeks.

These numbers are deliberately low. A small, good, durable open-source product is a valid result; the kill criteria are for a project that is neither growing nor maintainable. Where a criterion is a judgment call (the ecosystem stall rule), the maintainers decide it in writing, with the signals listed — it is not dressed up as a measurement it is not.

---

## 5. What would change the architecture

Recorded so that the change is a decision, not a drift.

| Change | Trigger | Consequence |
|---|---|---|
| Canvas moves to WebGL for content | Interactive modules are no longer the product | Full rewrite of the render layer; modules lose DOM; reject unless the product changes |
| Plugins move to WebAssembly | Compute-heavy third-party modules are requested by at least three authors | Adds a compute tier; UI stays in the view tree ([06 §12](06-modules-plugins.md#12-what-is-deliberately-not-in-v1)) |
| CRDT for sync | Multi-user (P2) is funded | Storage and sync rework; command shape already compatible ([07 §7.4](07-data-api.md#74-sync-protocol)) |
| SQLite as the only database | UD-03 resolves toward it | Persistence matrix changes; Postgres kept for hosted tier only, or dropped |
| Node replaced by another runtime | A runtime change reduces Pi memory by a large margin | Server port; the API is the contract, so the client does not change |
| Custom-DOM plugin mode | A class of modules cannot be built with the vocabulary | Reject by default; if adopted, a separate trust tier with a separate threat model and a separate origin |

This table is also published in the repository as `docs/architecture-change-triggers.md`, referenced from CONTRIBUTING.md, so it is read before a PR, not only at milestone reviews.

---

## 6. Revision policy

This document is reviewed at every milestone and whenever a kill criterion is approached. Changes are made by pull request, with the reason in the commit message. Decisions that close an unresolved item move to the decision log in `docs/adr/` and are removed from §3 here with a pointer.
