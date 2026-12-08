# AGENTS.md — Working rules for AI coding agents

This repository is Mosaic, a modular personal workspace platform. Read these before changing anything:

1. [docs/00-index.md](docs/00-index.md): what the project is and which document governs which area.
2. [docs/05-architecture.md](docs/05-architecture.md) and [docs/06-modules-plugins.md](docs/06-modules-plugins.md): the engine, the command bus, the module contract.
3. [docs/08-security.md](docs/08-security.md): if your change touches a sandbox, a proxy, a capability, a secret or authentication, stop and read it fully.
4. [docs/03-ux-interaction.md](docs/03-ux-interaction.md) and [docs/04-design-system.md](docs/04-design-system.md): if your change touches UI.
5. [docs/architecture-change-triggers.md](docs/architecture-change-triggers.md): what would change the architecture, so a proposal arrives as a decision, not a drift.

The docs are the specification. If code and docs disagree, do not silently pick one: say so in your change description and raise it.

---

## 1. Scope of your work

- Do the task you were given. Do not refactor, rename or reformat code outside it.
- Bounded tasks suit agents best: a first-party module against a stable SDK, tests and fixtures, documentation, token and component scaffolding, migrations of a known shape, and mechanical changes across files.
- Tasks that need a human decision first, and must not be started by an agent alone: the engine's state machine and snapping, the command bus and reducers, the module runtime, the sandbox and RPC, the proxy and its address policy, authentication and sessions, sync and conflict logic, the bundle format, capability definitions, and anything in the security suite.
- If a task requires one of those, write up what you would change and why, and stop for review.

## 2. Hard rules

### Architecture
- **Every state change is a command.** Never mutate the document, the entity store or module state directly. Add a command with a schema, a reducer, an inverse (if reversible) and tests.
- **Module code never reads another module's state.** Shared data goes through entities (with a capability) or ports (with a binding).
- **Frames are DOM. Edges and guides are SVG. No module content is drawn to canvas or WebGL.**
- **No React state updates during pointer moves.** Engine updates are imperative until gesture commit.
- **The connection vocabulary is closed.** Do not add a binding kind, a value type or a port kind without an ADR.
- **The engine does not depend on React or `packages/ui`.**
- **First-party modules use the host-mediated primitives** (`ctx.setTimeout`, `ctx.on`, `ctx.signal`), never bare globals; isolation guarantees are exactly as strong as these primitives ([06 §11](docs/06-modules-plugins.md#11-error-isolation)).

### Dependencies
- **No new runtime dependency without an ADR** in `docs/adr/`. State the licence and why the existing stack cannot do it.
- Licences must be on the allowed list in [docs/11 §3.3](docs/11-deployment-opensource.md#33-dependency-licence-policy). Never add a source-available, BUSL, SSPL or licence-key dependency.
- Do not add install scripts. Do not add `postinstall` behaviour.
- Use the lockfile. Install with `--frozen-lockfile` in CI.

### Security
- **Never log secrets, session tokens, entity bodies or module payloads.** Redact headers by name ([08 §5.3](docs/08-security.md#53-what-never-receives-a-credential)). The RPC handshake nonce is never logged.
- **Never widen a capability, a proxy rule or a sandbox attribute silently.** Any change to them needs an ADR and a test in `tests/security/` in the same PR.
- **Never add `allow-same-origin` to the sandbox,** never add `connect-src` to the sandbox CSP, never let a plugin set `allow_private`. Origin identity for the sandbox comes from the nonce handshake and port transfer, never from `event.origin` string comparison ([08 §4.5](docs/08-security.md#45-rpc-handshake-and-channel)).
- **Never return a secret value** from any API or RPC method.
- Sanitise all remote HTML and SVG; never render remote markup with `innerHTML`, `dangerouslySetInnerHTML` or equivalent.
- No `eval`, `new Function`, or dynamic code loading from remote URLs.
- Validate all input at the boundary with the schema package. Do not trust client-provided identities; derive instance identity from the session — including on the proxy route ([07 §5](docs/07-data-api.md#5-state-isolation-in-storage)).

### UI
- **Tokens only.** No raw colour values, no primitive token names in components, no hard-coded font sizes outside the type scale ([docs/04](docs/04-design-system.md)).
- **Every control has an accessible name.** Every gesture has a keyboard or menu equivalent. Drag-and-drop always has "Send to…" or "Link to…".
- Respect `prefers-reduced-motion`. Animate only `transform` and `opacity` on the canvas.
- Modules use the host's state components (`EmptyState`, `LoadingSkeleton`, `StaleBanner`, `ErrorState`, `ReadOnlyNotice`) — first-party via imports, third-party via the view-tree vocabulary. Do not invent new visual states.
- All user-visible strings are externalised. No exclamation marks, no marketing copy in the product ([03 §10](docs/03-ux-interaction.md#10-copy-and-voice)).

### Data
- Schema changes are SQL migrations, reviewed. Never edit an applied migration.
- Module `stateVersion` increments on any state shape change, with a pure migration and a fixture for the previous version ([docs/06 §10](docs/06-modules-plugins.md#10-versioning-and-migration)). For third-party modules, migrations run inside the sandbox; the host never executes plugin code.
- Entity schema changes are additive within a version.
- Never store a secret in the workspace bundle, in a template, or in client storage.

## 3. Definition of done

A change is done when all of these are true. Say which ones you did not do.

1. The change does what the task asked, and nothing else changed for unrelated reasons.
2. Types check with no `any` added to public APIs.
3. Unit tests cover the new logic; property tests where [docs/10 §2, §6, §9](docs/10-testing-performance.md) call for them.
4. Every new command has a schema, a reducer, an inverse if reversible, and a test.
5. Every new UI state has a rendered test, and axe passes on the changed screen.
6. If the change touches security-sensitive code, the security suite has a test for it.
7. If the change affects performance-sensitive paths (engine, render, sync), the relevant benchmark is run and the result is in the PR.
8. Docs that describe the changed behaviour are updated in the same PR, or the PR says why not.
9. No secrets, tokens, personal data or real addresses are in the diff, the fixtures or the logs.
10. The commit message follows Conventional Commits, with DCO sign-off.

## 4. Verification and honesty

- Say what you actually ran. "Typecheck and unit tests pass" is a claim; say so only if you ran them.
- If you could not run a check (no browser, no Postgres, no device), say which one and what remains unverified.
- Do not claim a performance number you did not measure.
- Do not claim a browser behaviour you did not test. If a behaviour is assumed from documentation, label it as assumed.
- If a doc is wrong, say so and propose the correction. Do not work around it silently.

## 5. Things that are decisions, not implementation details

Stop and ask before doing any of these:

- Changing the stack in [docs/05 §1](docs/05-architecture.md#1-summary-of-decisions).
- Adding a plugin capability, a value type, a port kind or a connection kind.
- Making any third-party module network-capable beyond what [docs/08 §6](docs/08-security.md#6-network-access) allows.
- Adding telemetry or any outbound request not initiated by the user.
- Adding a financial or credential-connecting module ([docs/08 §9](docs/08-security.md#9-the-financial-and-credential-module-problem)).
- Introducing multi-user features, CRDTs, or a hosted registry before the roadmap says so.
- Changing the licence of any package.
- Renaming the product or any published identifier (module ids, bundle format, API paths).

## 6. Working with the repository

- Work on a branch other than the default branch. Open pull requests with a short title and a description drawn from the commits.
- Do not force-push shared branches.
- Do not merge your own pull request into a protected branch.
- After addressing review comments, reply to each one with what changed.
- Keep generated files (token CSS, SBOM, bundles, lockfile changes you did not intend) out of unrelated commits.
