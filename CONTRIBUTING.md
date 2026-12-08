# Contributing to Mosaic

Thanks for reading this far. The project is in its blueprint phase, so the most
valuable contributions right now are reviews of the governing documents —
architecture, security, data model — and issues that sharpen a decision.

## 1. Before you start

- Read [docs/00-index.md](docs/00-index.md); it maps every document to its area.
- Check the issue tracker for an existing discussion.
- For architecture or API changes, open an RFC (a short Markdown proposal in
  `docs/rfcs/`) **before code**. Read
  [docs/architecture-change-triggers.md](docs/architecture-change-triggers.md)
  first: if your proposal touches something in that table, it is a decision,
  not an implementation detail.
- The docs are the specification. If code and docs disagree, say so in your
  change description and raise it; do not silently pick one.

## 2. What needs an ADR

Any new dependency, any change to the command bus, the module contract, the
connection vocabulary, the capability table, the sandbox, the proxy, the schema
formats, or the data model. The ADR template lives in `docs/adr/`.

Licence policy: new runtime dependencies must be MIT, Apache-2.0, BSD, ISC,
0BSD or CC0 without review; anything else needs an ADR; source-available,
BUSL, SSPL and licence-key dependencies are denied
([docs/11 §3.3](docs/11-deployment-opensource.md#33-dependency-licence-policy)).

## 3. Development setup

Coming with the first code milestone (roadmap weeks 1–3): `pnpm` install, test
commands, and how to run the sandbox origin locally. Until then there is no
build to run.

## 4. Code standards

- TypeScript strict; no `any` in public APIs.
- No new runtime dependency without an ADR.
- Tokens only in UI: no raw colours, no primitive token names in components.
- Keyboard and accessible names for all controls.
- Tests in the same PR; security tests in `tests/security/` for anything
  touching the sandbox, proxy, capabilities or auth.

## 5. Agent-authored contributions

Permitted, with the same review standard. The author (human or agent) must
understand and be able to explain the change.
[AGENTS.md](AGENTS.md) governs agents working in this repository.

## 6. Commits

Conventional Commits (`feat(engine): …`, `fix(proxy): …`) with DCO sign-off
(`git commit -s`); one logical change per commit. By signing off you certify
the [Developer Certificate of Origin](https://developercertificate.org/).

## 7. Pull requests

Use the PR template: acceptance criteria touched, tests added, security note
(required for anything touching docs/08 §4–§6), screenshots for UI changes.

## 8. Review

Two approvals for engine, runtime, proxy, sandbox, auth and migrations; one
for everything else.

## 9. Conduct

This project follows the [Contributor Covenant 2.1](CODE_OF_CONDUCT.md).

## 10. Security

Do not open public issues for vulnerabilities. Use the private advisory
channel described in [SECURITY.md](SECURITY.md). Acknowledgement within 3
working days; fix or mitigation plan within 14 days for high severity;
coordinated disclosure within 90 days.
