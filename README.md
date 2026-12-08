# Mosaic

![Stage](https://img.shields.io/badge/stage-blueprint--pre--code-blue)
![License](https://img.shields.io/badge/license-AGPL--3.0--only-blue)
![SDK licence](https://img.shields.io/badge/SDK_%26_format-Apache--2.0-green)
![Self-hosted](https://img.shields.io/badge/self--hosted-Docker_Compose-informational)
![Accessibility](https://img.shields.io/badge/accessibility-WCAG_2.2_AA_target-purple)
[![Contributor Covenant](https://img.shields.io/badge/Contributor_Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)

**Status: blueprint, pre-code.** The repository currently contains the governing document set for the build — architecture, contracts, schemas, security model, testing strategy, roadmap. There is no application code yet. The first implementation milestone is described in [docs/09-roadmap.md](docs/09-roadmap.md).

## What it is

Mosaic is a self-hostable workspace platform where the workspace is a canvas of **live, interactive modules** — a calendar, a task board, a home-server monitor, an RSS reader, a chart — that share one data space and can be bound to one another through a small, closed vocabulary of typed connections.

- **Not a dashboard.** You arrange it freely; there is no YAML; the content talks to itself.
- **Not a whiteboard.** The pieces are applications with state, commands and keyboard behaviour, not notes and ink.
- **A portable file.** The workspace exports as a documented, versioned `.mosaic.json` bundle — layout, config, bindings — that imports into a fresh instance and survives the project.

## Read the blueprint

Start here:

|| Doc | What it governs |
|---|---|
| [docs/00-index.md](docs/00-index.md) | The map: what each document governs, and the twelve decisions everything follows |
| [docs/01-vision-market.md](docs/01-vision-market.md) | The bet, the competitor analysis, and the honest attack on the concept |
| [docs/02-prd.md](docs/02-prd.md) | Requirements, the P0 module set, MVP acceptance criteria |
| [docs/08-security.md](docs/08-security.md) | Threat model, sandbox, capabilities, proxy policy |
| [docs/12-risks-decisions.md](docs/12-risks-decisions.md) | Risks, kill criteria, open decisions |

The full set is indexed in [docs/00-index.md](docs/00-index.md).

## Where things stand

- **Week 0 of the roadmap:** ADRs 0001–0017, the trademark/name clearance (the name \"Mosaic\" is a placeholder until cleared — see [TRADEMARK.md](TRADEMARK.md)), and repo scaffolding.
- **Plugin support in v1.0 is self-asserted code with a permission prompt**, not reviewed code: third-party modules run in a cross-origin sandbox and can only do what you grant per workspace. The design docs say this in the same words.
- **No telemetry, no hosted tier in year one.** The hosted tier, if it happens, will be AGPL like the app.
- **No new runtime dependencies without an ADR** — everything beyond the core plumbing (pnpm, pnpm-workspace, typescript, typescript-eslint, eslint) needs an ADR.

## Development

To set up development:

```bash
# Install pnpm globally if you don't have it
npm install -g pnpm@9.15.9

# Install dependencies
pnpm install --frozen-lockfile

# Available commands:
pnpm lint          # Run ESLint
pnpm typecheck     # Run TypeScript type checking
pnpm test          # Run Vitest (unit tests)
pnpm build         # Build the project

# Design tokens (docs/04):
pnpm tokens:build  # Generate tokens.css from packages/tokens/tokens.json
pnpm tokens:check  # WCAG contrast check on the token pairs; exits 1 on failure
```

CI runs lint, typecheck and the unit suite on every pull request and push to `main` (`.github/workflows/ci.yml`, Node 22, `pnpm install --frozen-lockfile`).

## Licence

- The app, engine, UI and modules: **AGPL-3.0-only** ([LICENSE](LICENSE)).
- The SDK, schema, bundle format and reference plugins: **Apache-2.0**, so module authors are unencumbered.
- Documentation and templates: **CC-BY-4.0**.

Third-party attributions are collected in [NOTICE.md](NOTICE.md).

## Data ownership promise

Your workspace leaves in a form that still works. The export format is documented and remains importable; if this project is ever abandoned, the bundle format and schema alone are enough to recover a workspace. That promise is written into [docs/11-deployment-opensource.md §9.5](docs/11-deployment-opensource.md#95-what-the-project-promises).

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). The blueprint phase especially wants review of the architecture and security docs; disagreement with a decision belongs in an issue or an RFC, not a drive-by PR. Security issues go to the private channel in [SECURITY.md](SECURITY.md), never a public issue.

Security issues go to the private channel in [SECURITY.md](SECURITY.md), never a public issue.