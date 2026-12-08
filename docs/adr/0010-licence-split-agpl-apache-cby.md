# ADR 0010 - Licence split: AGPL-3.0 app, Apache-2.0 SDK/schema/format, CC-BY templates and docs

Status: Accepted

## Context

docs/11-deployment-opensource.md §3.1–3.2 defines the licence strategy: "apps/*, engine, ui, modules/*, tools, deploy: AGPL-3.0-only" and "schema, sdk, sdk-testing, tokens, test-utils, plugins/* (reference plugins): Apache-2.0." docs/11 §3.3 states the licence allowlist includes MIT, Apache-2.0, ISC, SIL OFL. docs/05 §1 table shows SDK/schema/packages as Apache-2.0.

## Decision

The app (frontend, engine, first-party modules, server) is AGPL-3.0. The SDK, schema, format, tokens, test-utils, and reference plugins are Apache-2.0. Templates and documentation are CC-BY-4.0.

## Consequences

- Community can build and distribute plugins without AGPL copyleft to their own code
- SDK users can integrate with proprietary tools
- Documentation can be freely reused and translated
- Templates are content, not code, and should be shareable
- Source-available, BUSL, SSPL dependencies remain forbidden