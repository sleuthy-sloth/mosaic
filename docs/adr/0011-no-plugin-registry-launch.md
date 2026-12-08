# ADR 0011 - No plugin registry at launch; static index from v1.1

Status: Accepted

## Context

docs/11-deployment-opensource.md §7 states: "No plugin registry at launch; static index from v1.1." docs/08 §11 specifies the phases: v1.0 has install from URL or file with no review, v1.1 adds a static index with automated and manual review, signatures, and revocation.

## Decision

v1.0 ships with install-from-URL/file only; no registry. v1.1 introduces a static index (index.json in a public repository) with review, signatures, and revocation. A hosted registry is deferred to 2.0.

## Consequences

- v1.0 third-party modules are self-asserted code with a permission prompt, not reviewed code
- Owner is responsible for v1.0 installs; documented plainly
- Index review includes automated scans, capability justification, manual source review
- Signatures prove provenance but do not raise trust tier
- Revocation disables versions without destroying owner data