# ADR 0007 - PostgreSQL 16 as the only database in v1

Status: Accepted

## Context

docs/05-architecture.md §6.3 states: "Self-hosters on a Pi run Postgres 16 in a container with about 150 MB resident memory on idle. This is acceptable for the stated target. A sqlite build was considered as an alternative for single-user installs; it is not built in v1 because it would double the persistence test matrix and the v2 hosted tier needs Postgres semantics." docs/05 §1 table shows PostgreSQL 16 chosen over SQLite and others.

## Decision

PostgreSQL 16 is the only database in v1. No SQLite alternative build.

## Consequences

- Single persistence test matrix
- v2 hosted tier uses the same database semantics
- Self-hosters on Pi require ~150 MB resident memory for idle Postgres
- If testers cannot run Postgres comfortably on the reference Pi, this will be reopened (tracked in docs/12-risks-decisions.md)