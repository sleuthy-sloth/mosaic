# Governance

## Roles

| Role | Who | Powers |
|---|---|---|
| Contributor | Anyone | Issues, PRs, discussions |
| Reviewer | Earned: sustained, quality review | Approves PRs outside the two-approval areas; triages issues |
| Maintainer | Invited by maintainers | Merges; two-approval areas; releases |
| Plugin reviewer | Invited, after security training (from v1.1) | Reviews index listings |
| Steering | Three maintainers, once there are three | Resolves disputes; approves ADRs that change licence, data model or security model |

## Decision-making

- **Architecture and API changes:** RFC, then ADR. Discussion period of at
  least seven days for changes to the module contract, the bundle format, or
  the capability table.
- **Licence and trademark changes:** Steering, with public comment for 30 days.
- **Security model changes:** Steering, with an external reviewer's note
  recorded.
- Disagreements that remain after discussion go to a Steering decision, which
  is recorded with its reasons.

## Early governance

Until three maintainers exist, the founding maintainer decides and records the
reasons in ADRs. The project does not pretend to be more democratic than its
size allows; it does publish its decisions and their reasons, which is the
part that matters to contributors.

## Funding

- v1: GitHub Sponsors and Open Collective, with the funding policy published.
  No ads, no telemetry, no data sales — stated in the README and kept.
- v2: an optional hosted instance and paid support, with the open-source app
  unchanged and AGPL-licensed. The hosted tier must not hold features back
  from self-hosters that are needed for the product to work.

## What the project promises

- The workspace format is documented and remains importable. If the project is
  ever abandoned, the export format and the documented schema alone are enough
  to recover a workspace.
- Deprecations have windows (one major release minimum).
- Security issues have a disclosure policy and a response target
  ([SECURITY.md](SECURITY.md)).
- Maintainers will say so in writing if the project is no longer actively
  developed.
