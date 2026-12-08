# Architecture change triggers

This is the [12 §5](12-risks-decisions.md#5-what-would-change-the-architecture) table, published standalone so it is read before a PR, not only at milestone reviews. If your proposal touches anything below, stop: it is a decision, not an implementation detail. Write it up, get the ADR ([CONTRIBUTING.md](../CONTRIBUTING.md) §2), and let the maintainers decide.

| Change | Trigger | Consequence |
|---|---|---|
| Canvas moves to WebGL for content | Interactive modules are no longer the product | Full rewrite of the render layer; modules lose DOM; reject unless the product changes |
| Plugins move to WebAssembly | Compute-heavy third-party modules are requested by at least three authors | Adds a compute tier; UI stays in the view tree ([06 §12](06-modules-plugins.md#12-what-is-deliberately-not-in-v1)) |
| CRDT for sync | Multi-user (P2) is funded | Storage and sync rework; command shape already compatible ([07 §7.4](07-data-api.md#74-sync-protocol)) |
| SQLite as the only database | UD-03 resolves toward it | Persistence matrix changes; Postgres kept for hosted tier only, or dropped |
| Node replaced by another runtime | A runtime change reduces Pi memory by a large margin | Server port; the API is the contract, so the client does not change |
| Custom-DOM plugin mode | A class of modules cannot be built with the vocabulary | Reject by default; if adopted, a separate trust tier with a separate threat model and a separate origin |
