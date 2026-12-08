# 11 — Deployment and Open-Source Strategy

Deliverables 15 and 16. Deployment is written for the self-hoster first, because that is the v1.0 user. Hosted operation is a v2 concern and is noted only where a v1 decision constrains it.

---

## 1. Deployment architecture

```
            ┌──────────────────────────── host (Pi 5 / NAS / laptop) ───────────────────────────┐
 browser ──►│ Caddy (TLS)  ──►  mosaic (Node 22, API + static web app)  ──►  postgres:16        │
            │      │                 │  ▲                                                        │
            │      │                 │  └── outbound: proxy policy (08 §6), checks (LAN allowed) │
            │      └──► mosaic-modules (sandbox origin, static plugin bundles only) ────────────┘
            └─────────────────────────────────────────────────────────────────────────────────────┘
```

- Three containers: `mosaic`, `postgres`, and `caddy`. Caddy is optional if the owner already runs a reverse proxy; the Compose file ships with it enabled.
- Two hostnames are required for full functionality: the app (`mosaic.example`) and the sandbox origin (`mosaic-modules.example`), a different registrable domain ([08 §4.2](08-security.md#42-origin)). With only one hostname, third-party modules are disabled and everything else works. The different-registrable-domain rule is **enforced at boot and in the installer** ([08 §4.2](08-security.md#42-origin)), not just documented.
- A single process serves the web app and the API. Static assets are long-cached by content hash; `index.html` and the service worker are not cached.
- **The sandbox hostname is enforced inside the app, not only in Caddy.** A request whose `Host` is the sandbox origin but whose path is not `/r/*` or `/healthz` is answered with 404 before routing (tested, [10 SEC-13](10-testing-performance.md#31-sandbox-and-isolation)). The isolation is a property of the app, with the Caddyfile as a second layer.
- Storage: Postgres data directory; plugin bundles and thumbnails on the `mosaic` data volume; the secret key file mounted read-only.

### 1.1 Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `MOSAIC_PUBLIC_URL` | Yes | e.g. `https://mosaic.example`; sets cookies, CSP, CORS and share links |
| `MOSAIC_SANDBOX_ORIGIN` | No | e.g. `https://mosaic-modules.example`; absence disables third-party modules |
| `DATABASE_URL` | Yes | Postgres connection string |
| `MOSAIC_SECRET_KEY_FILE` | Yes | Path to the 32-byte key file, mode 0600 ([08 §5.1](08-security.md#51-storage)) |
| `MOSAIC_DATA_DIR` | Yes | Plugin bundles, thumbnails, upload staging |
| `MOSAIC_LOG_LEVEL` | No | Default `info` |
| `MOSAIC_METRICS_TOKEN` | No | Enables `/metrics` when set |
| `MOSAIC_TRUST_PROXY` | No | Number of proxy hops whose `X-Forwarded-For` is trusted; default `1` in the Compose file. The exposure guidance ([§2.6](#26-exposure-guidance)) says what to set when another proxy or Cloudflare sits in front of Caddy: rate limits and logs key off the client IP, and a wrong value rate-limits the proxy's IP instead of clients' |

No variable holds a credential except the key file path. Everything else is configuration.

---

## 2. Container and Compose

### 2.1 Image

- Multi-architecture (`linux/amd64`, `linux/arm64`) built from one Dockerfile with a multi-stage build: dependencies and build in a builder stage, runtime stage on `node:22-slim` (or a distroless Node base if it meets the Pi memory budget; decided by measurement in week 19, [12 UD-17](12-risks-decisions.md#3-unresolved-decisions)).
- Runs as a non-root user; root filesystem read-only with a writable data volume and `/tmp` as tmpfs.
- `HEALTHCHECK` uses `/readyz`.
- No package manager, shell utilities or build tools in the runtime image beyond what the health check needs.
- Labels: OCI source, version, licence (`AGPL-3.0-only`), and the SBOM digest.

### 2.2 Compose file (specification)

```yaml
# docker-compose.yml — specification; the shipped file follows this shape
services:
  mosaic:
    image: ghcr.io/<org>/mosaic:1
    restart: unless-stopped
    user: "10001:10001"                     # non-root; the data volume and key file are owned by this uid
    environment:
      MOSAIC_PUBLIC_URL: https://mosaic.example
      MOSAIC_SANDBOX_ORIGIN: https://mosaic-modules.example
      DATABASE_URL: postgres://mosaic:${POSTGRES_PASSWORD}@postgres:5432/mosaic
      MOSAIC_SECRET_KEY_FILE: /run/secrets/mosaic_key
      MOSAIC_DATA_DIR: /data
      MOSAIC_TRUST_PROXY: "1"
    volumes:
      - mosaic-data:/data
      - ./secrets/mosaic_key:/run/secrets/mosaic_key:ro
    read_only: true
    tmpfs: [/tmp]
    depends_on:
      postgres: { condition: service_healthy }
    security_opt: [no-new-privileges:true]
    cap_drop: [ALL]

  postgres:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_DB: mosaic
      POSTGRES_USER: mosaic
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - pg-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U mosaic -d mosaic"]
      interval: 10s

  caddy:
    image: caddy:2
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
    depends_on: [mosaic]

volumes:
  mosaic-data:
  pg-data:
  caddy-data:
```

Notes for the shipped file:
- `POSTGRES_PASSWORD` is generated by the installer script into `.env` with mode 0600; the installer never prints it.
- **First-boot race.** On a fresh install the app starts while Postgres is still initialising its data directory; a `service_healthy` gate passes as soon as the socket listens, not when the database is ready for connections. The app therefore retries its database connection and migration with capped exponential backoff (up to 5 minutes) and logs plain-language progress. A separate init container is not required for this, and the retry is covered by the install test.
- **File ownership.** The container runs as uid 10001. The installer creates `secrets/mosaic_key` owned by 10001 (or world-readable *only if* the host cannot chown — the installer prints which happened and what to fix), and the `mosaic-data` volume is chowned on first run by an init step in the entrypoint. Without this, the stack fails closed on first boot with a confusing permission error, which is the most common self-host failure mode for read-only non-root images.
- Postgres is not published to the host network.
- The Caddyfile routes both hostnames to `mosaic`. The sandbox hostname serves only `/r/*` and `/healthz`; every other path returns 404 there. The app enforces the same rule by `Host` header ([§1](#1-deployment-architecture)), so the isolation does not depend on the proxy config being right.

### 2.3 Installer

A single script (`deploy/install.sh`, POSIX shell, reviewed like production code) that:
1. Checks Docker and Compose versions; checks architecture.
2. Asks for the public hostname and the sandbox hostname, and **runs the registrable-domain check on the pair before continuing** ([08 §4.2](08-security.md#42-origin)): same site or identical → the installer says third-party modules will be disabled and asks whether to proceed or change the hostname.
3. Generates the Postgres password and the 32-byte secret key; writes `.env` and `secrets/mosaic_key` at mode 0600, owned by the container uid.
4. Prints, once, a reminder to back up `secrets/mosaic_key` **separately** from the database backups, and what is lost without it.
5. Starts the stack and waits for `/readyz` (through the app's own retry window).
6. Prints the first-run URL.

The installer does not download and execute anything beyond the pinned image tags.

### 2.4 Upgrades

1. The new image is pulled. The migration runner takes a `pg_dump` into the data volume before applying schema changes.
2. Migrations run forward-only. Failure stops the container; the previous image is restored by the documented rollback (`docker compose` with the previous tag, plus restore of the dump if the schema changed).
3. Module state migrations run lazily on instance load ([06 §10.2](06-modules-plugins.md#102-state-migrations)), so an upgrade never migrates all data at once.
4. Release notes state whether a restore is needed on rollback. Release gate: the upgrade test in [10 §13](10-testing-performance.md#13-ci-gates) runs from the previous release with a populated database.

### 2.5 Backups

Three artefacts, all three required; the documentation states this in the first paragraph, not as a footnote:
- **Database:** nightly `pg_dump -Fc` by a small sidecar or cron job, kept for 14 days, to a path the owner chooses. Restore procedure: stop `mosaic`, `pg_restore`, start.
- **Data volume (`MOSAIC_DATA_DIR`):** plugin bundles, templates and thumbnails. A restore from `pg_dump` alone leaves `plugin_versions.bundle_path` rows pointing at files that no longer exist, and every third-party module instance fails its integrity check on load. The documented procedure is a tar of the data volume taken on the same schedule as the dump; restoring one without the other is called out as broken by design.
- **Secret key:** back up separately. Without it, database and volume restore fine, but credentials must be re-entered and bindings re-made.
- **Workspace bundles:** Settings → Data can export every workspace as a structure-and-data bundle. This is the portable backup, and it is the one that restores across instances.

### 2.6 Exposure guidance

The documentation recommends, in this order: a private network only (LAN, or Tailscale/WireGuard); a reverse proxy with TLS and authentication in front of the app if it must be reachable remotely. Exposing the login page directly to the internet is documented as "possible, not recommended". Rate limits on login ([08 §13.2](08-security.md#132-sessions-and-authentication)) exist, but they are not a substitute for a private network. If another proxy or a CDN sits in front of Caddy, `MOSAIC_TRUST_PROXY` must be raised to the real hop count, or rate limits and abuse controls key off the wrong IP; the docs give the value for the two common cases (one extra nginx hop; Cloudflare).

### 2.7 Platform notes

- **Raspberry Pi 5 (8 GB):** the reference server. Storage on SSD, not SD card, for Postgres write load; the documentation says so.
- **Synology / QNAP / Unraid:** Compose-compatible; a template is a P1 deliverable.
- **Umbrel / CasaOS:** P1, if demand appears.
- **Hosted (v2):** same image, different Compose; multi-user and billing are out of scope here. The hosted tier will be AGPL like the app; it does not get a proprietary licence ([12 UD-07](12-risks-decisions.md#3-unresolved-decisions)).

---

## 3. Licence strategy

### 3.1 Split

| Component | Licence | Reason |
|---|---|---|
| `apps/web`, `apps/server`, `packages/engine`, `packages/ui`, `packages/modules/*`, `tools`, `deploy` | **AGPL-3.0-only** | A self-hostable app that is run as a network service should share changes made to it. This keeps a closed hosted fork from taking the code without giving back. |
| `packages/schema` (types, commands, bundle format, manifest) | **Apache-2.0** | Module authors and other tools must be able to use the format without copyleft concern. |
| `packages/sdk`, `packages/sdk-testing` | **Apache-2.0** | Plugins must be free to choose any licence, including proprietary. |
| `packages/tokens`, `packages/test-utils` | **Apache-2.0** | Shared by modules and tools. |
| `plugins/*` (reference plugins) | **Apache-2.0** | Examples are copied. |
| `templates/*` | **CC-BY-4.0** | Content, not code. |
| Documentation | **CC-BY-4.0** | Standard for open-source docs. |
| Name and logo | Trademark policy, separate | Protects the brand from fork confusion without restricting code use. |

Third-party modules do not depend on `packages/ui` (AGPL) or any app package: their contract is the Apache-licensed `packages/sdk` plus the host-rendered view tree ([06 §9](06-modules-plugins.md#9-sandbox-protocol-third-party-modules)), so the "unencumbered for module authors" promise in [00](00-index.md) D10 holds without a licence carve-out.

### 3.2 Why AGPL and not MIT or Apache for the app

The product is a network service that people run for themselves and might, later, be offered as a hosted service. MIT or Apache would let a hosting company take the app and close their changes. AGPL does not prevent commercial use; it requires source for modified network services. This is the trade the project makes, and some companies will not use AGPL software at all. That cost is accepted: the target user is self-hosting, and enterprise adoption is not in the first year's plan.

The SDK and format are permissive because they are what third parties must depend on. Making them copyleft would discourage the ecosystem that the product's differentiation depends on.

### 3.3 Dependency licence policy

| Allowed without review | Allowed with review and an ADR | Denied |
|---|---|---|
| MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, CC0 | MPL-2.0, LGPL (dynamic linking only), CC-BY | GPL-2/3 for linked code, SSPL, BUSL and other source-available licences, Commons Clause, proprietary, licences requiring a runtime licence key |

The denied list exists because of the tldraw case ([01 §3.3](01-vision-market.md#33-the-engine-layer-build-vs-buy)): a dependency that can be relicensed or gated after adoption is a permanent risk. CI runs a licence scan on every PR; the allowed list is in the repository, and new licences require an ADR.

### 3.4 Contributions

- **DCO (Developer Certificate of Origin)** sign-off on each commit, not a CLA, for v1. A DCO keeps contributions simple and does not give the maintainers the right to relicense. That is the intended effect for now, because it constrains future moves toward proprietary licensing.
- The question of a CLA before a hosted tier exists is recorded as UD-07 in [12](12-risks-decisions.md#3-unresolved-decisions), with the decision point moved *before* any hosted-tier work: under DCO, a proprietary hosted tier is not available without relicensing, and gathering a CLA retroactively from years of contributors is not a plan.

### 3.5 Trademark

"Mosaic" is a common word and a crowded name in software. The name must be cleared before public release, including the app store-style and package-registry names (R-09). A trademark policy will allow forks to run the code, forbid use of the name and logo for a fork's product, and require a changed name for any fork that distributes modified builds under a confusingly similar name. The policy is short and plain; it is not a licence restriction on code.

### 3.6 Third-party content

- Fonts: Geist under OFL, subject to the licence check in UD-02.
- Icons: Lucide, ISC.
- Templates may include sample data; sample data must be fictional. Real addresses, feeds and names are prohibited in shipped content.
- Feed and weather data: the upstream terms govern use. The app attributes sources as each upstream requires.

---

## 4. Contribution guidelines

Shipped in the repository as `CONTRIBUTING.md` with these sections:

1. **Before you start:** read [docs/00-index.md](00-index.md); check the issue tracker for an existing discussion; for architecture or API changes, open an RFC (a short Markdown proposal in `docs/rfcs/`) before code. Read `docs/architecture-change-triggers.md` before proposing anything the [12 §5](12-risks-decisions.md#5-what-would-change-the-architecture) table governs.
2. **What needs an ADR:** any new dependency, any change to the command bus, the module contract, the connection vocabulary, the capability table, the sandbox, the proxy, the schema formats, or the data model. The ADR template is in `docs/adr/`.
3. **Development setup:** the `pnpm` commands, the test commands, and how to run the sandbox origin locally with `localhost` aliases.
4. **Code standards:** TypeScript strict; no `any` in public APIs; no new runtime dependency without an ADR; tokens only in UI (no raw colours); keyboard and accessible names for all controls; tests in the same PR.
5. **Agent-authored contributions:** permitted, with the same review standard; the author must understand and be able to explain the change. [AGENTS.md](../AGENTS.md) governs agents working in the repository.
6. **Commits:** Conventional Commits (`feat(engine): …`, `fix(proxy): …`) with DCO sign-off; one logical change per commit.
7. **Pull requests:** template with the acceptance criteria touched, the tests added, the security note (required for anything touching §4–§6 of [08](08-security.md)), and screenshots for UI changes.
8. **Review:** two approvals for engine, runtime, proxy, sandbox, auth and migrations; one for everything else.
9. **Conduct:** Contributor Covenant 2.1.
10. **Security:** do not open public issues for vulnerabilities; use the private advisory channel in `SECURITY.md`. Acknowledgement within 3 working days, fix or mitigation plan within 14 days for high severity, coordinated disclosure within 90 days.

Also shipped: issue templates (bug, feature, module request, plugin security report routed to the private channel), a `good first issue` label policy (scoped, tested, with a pointer to the relevant doc), and a `help wanted` label for SDK work.

---

## 5. Plugin developer documentation

Built as a static site from the repository's `docs/developers/`, with every code sample extracted and run in CI, so documentation cannot drift from the SDK. The README quickstart and module docs follow the same rule.

| Page | Purpose | Ships |
|---|---|---|
| Quickstart | A working module in 15 minutes: scaffold, run the harness, install into a local instance | v1.0 |
| Manifest reference | Every field of the manifest, with validation errors explained | v1.0 |
| Ports and bindings | Value types, port kinds, connection kinds, what each does, examples | v1.0 |
| Capabilities | Each capability, what it allows, the install prompt text, the risk | v1.0 |
| View tree reference | Every component, its props, accessibility requirements | v1.0 |
| Entities | The six kinds, their schemas, provenance rules | v1.0 |
| State and migrations | `stateVersion`, migration functions, fixture corpus, **where migrations run for sandboxed modules** ([06 §10.2](06-modules-plugins.md#102-state-migrations)) | v1.0 |
| Secrets and network | How to declare secrets, what the proxy allows, what it refuses | v1.0 |
| **What you cannot do, and why** | The sandbox, the excluded capabilities, the vocabulary limits, the reasons | v1.0; required before SDK publication ([06 §13](06-modules-plugins.md#13-developer-experience-for-sdk-contributors)) |
| Testing | `sdk-testing`, the fault-injection helpers, running the security checks on your module | v1.0 |
| Publishing | Bundles, hashes, signing (v1.1), index listing (v1.1) | v1.0 partial, v1.1 complete |
| Changelog and API stability | Versioning policy, deprecation windows | v1.0 |

Writing standard: each page opens with what the reader will be able to do, and ends with the failure messages they are likely to see and what they mean.

---

## 6. Template sharing

- **Format:** templates are `.mosaic.json` (`mosaic.workspace/1`, structure only), so they contain no code and no data. Their review risk is therefore low: the reviewable content is layout, module types, default config, and plugin references.
- **In the app (v1.0):** Save as template, import a template file, gallery of built-in and local templates.
- **Community (v1.1):** a public repository, `mosaic-templates`, where templates are added by pull request. A CI check validates the bundle, rejects embedded personal data (a scanner for emails, phone numbers and addresses), checks plugin references against the index, and renders a thumbnail for review.
- **Attribution:** each template records its author and licence in the bundle's metadata. Templates are CC-BY-4.0 by default.
- **Discovery:** the app's gallery reads the repository's index file, as the plugin index does (§7). No account is needed to browse.
- **Updates:** a template is a snapshot. Installing a newer template version creates a new workspace; it does not modify existing ones.

---

## 7. Plugin registry

### 7.1 Launch decision

**No hosted plugin registry at v1.0.** Installation is from a URL, a file, or a repository link. The documentation lists plugins the maintainers have tested, with the honest note that they were reviewed for the version tested and nothing more.

**Static index at v1.1.** An `index.json` in a public repository, generated by CI from accepted listing PRs, signed, and fetched by the app with ETag caching. It holds: plugin id, publisher, versions, bundle URLs and hashes, declared capabilities, review status, revocation entries ([08 §11](08-security.md#11-plugin-review-and-distribution)).

### 7.2 Why not a registry at launch

1. **Supply is the binding constraint.** A registry with ten plugins is worse than a list with ten plugins, because it implies a catalogue.
2. **Review capacity.** A registry implies review commitments. Maintainers cannot promise review turnaround in year one.
3. **Trust signalling.** A registry makes an implied endorsement. A static index with explicit review status says exactly what was checked.
4. **The sandbox is the control.** Until the index exists, the sandbox and the grant prompt are the controls. They are the same at launch and at v1.1; the index only adds discovery and review.

### 7.3 Triggers for a hosted registry (v2)

Build the hosted registry when at least two of these hold for two consecutive months:
- More than 15 third-party plugins are actively maintained and in use by people who are not their authors.
- The static index needs more than one PR review per day to keep up.
- Users ask for search, ratings or update notifications in the app more than the maintainers can answer by other means.
- Publishers ask for a way to deliver updates faster than the index allows.

---

## 8. Release strategy

### 8.1 Versioning

- The app follows semver. `0.x` until 1.0; breaking changes in `0.x` are announced in the changelog and the upgrade guide.
- The SDK and schema packages follow semver separately, from 1.0 onward.
- The bundle format is `mosaic.workspace/N`; the number changes only on breaking format changes, and the app reads the previous major for one release.
- API paths are `/api/v1`; a breaking change adds `/api/v2` and retires `/api/v1` after one major release ([07 §7.1](07-data-api.md#71-conventions)).

### 8.2 Channels and cadence

| Stage | Week | Audience | Notes |
|---|---|---|---|
| `0.1` internal | 8 | Maintainers and two testers | Engine and modules in progress |
| `0.5` alpha | 12 | Self-hosters who opt in | Persistence works; expect data resets (the docs say so, and the app warns) |
| `0.9` beta | 19 | Public, with a feedback channel | Plugin support behind a flag if not ready ([09 §8](09-roadmap.md#8-scope-cut-lines)) |
| `1.0` | 22 | Public | After two weeks of beta with no critical findings |
| `1.x` | Ongoing | Public | Monthly minor releases; patches as needed |

Channels: `stable` (the default Docker tag `1`) and `beta` (tag `1-beta`). Tags are `1.0.0`, `1.0`, and `1`; there is **no `latest` tag** — `latest` is the tag self-hosters put in Compose and forget, and this project's pitch is "no surprises". The tag `1` tracks the current major and is documented as doing so, so a future 2.0 is opt-in, not silent.

### 8.3 Changelog and upgrade notes

- Conventional Commits generate the changelog draft; a human edits it for user-visible language.
- Each release states: data migrations that run, whether a rollback needs a restore, changed environment variables, and removed or deprecated APIs.

### 8.4 Security releases

- Security fixes ship as patch releases to the current minor and to the previous minor for 90 days.
- Advisories are published with the fix, using GitHub's advisory format with a CVE where applicable.
- A security release never changes behaviour beyond the fix.

### 8.5 Deprecation

Any public API, SDK method, manifest field, or bundle field deprecated in one minor release remains for at least one major release, with a runtime warning in development and a changelog entry.

---

## 9. Community governance

### 9.1 Roles

| Role | Who | Powers |
|---|---|---|
| Contributor | Anyone | Issues, PRs, discussions |
| Reviewer | Earned: sustained, quality review | Approves PRs outside the two-approval areas; triages issues |
| Maintainer | Invited by maintainers | Merges; two-approval areas; releases |
| Plugin reviewer | Invited, after security training (P1) | Reviews index listings |
| Steering | Three maintainers, once there are three | Resolves disputes; approves ADRs that change licence, data model or security model |

### 9.2 Decision-making

- Architecture and API changes: RFC, then ADR. Discussion period of at least seven days for changes to the module contract, the bundle format, or the capability table.
- Licence and trademark changes: Steering, with public comment for 30 days.
- Security model changes: Steering, with an external reviewer's note recorded.
- Disagreements that remain after discussion go to a Steering decision, which is recorded with its reasons.

### 9.3 Early governance

Until three maintainers exist, the founding maintainer decides and records the reasons in ADRs. The project does not pretend to be more democratic than its size allows; it does publish its decisions and their reasons, which is the part that matters to contributors.

### 9.4 Funding

- v1: GitHub Sponsors and Open Collective, with the funding policy published. No ads, no telemetry, no data sales, which are stated in the README.
- v2: optional hosted instance and paid support, with the open-source app unchanged. The hosted tier is AGPL like the app ([12 UD-07](12-risks-decisions.md#3-unresolved-decisions)); it must not hold features back from self-hosters that are needed for the product to work.

### 9.5 What the project promises

- The format is documented and remains importable. If the project is ever abandoned, the export format and the documented schema are enough to recover a workspace. This is the direct answer to the InVision lesson in [01 §3.4](01-vision-market.md#34-failure-case-worth-studying-invision).
- Deprecations have windows.
- Security issues have a disclosure policy and a response target.
- Maintainers will say so in writing if the project is no longer actively developed.

---

## 10. Open-source launch checklist

- README: what it is, what it is not, screenshots, one-command install, the data-ownership promise, licence summary — including the plain statement that v1.0 third-party modules are self-asserted code with a permission prompt, not reviewed code ([08 §11.1](08-security.md#111-install-from-url-or-file-v10)).
- `LICENSE` (AGPL-3.0-only), `LICENSE` in each permissive package, `NOTICE` for third-party attributions, `SBOM` per release.
- `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `GOVERNANCE.md`, `TRADEMARK.md`, `FUNDING.yml`.
- Issue and PR templates.
- Plugin developer documentation (§5) and the template repository (§6).
- A public roadmap page derived from [09](09-roadmap.md), trimmed to user-visible items.
