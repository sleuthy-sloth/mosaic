# ADR 0017 - Test stack: Vitest, fast-check, Playwright, axe-core

Status: Accepted

## Context

docs/05-architecture.md §1 table shows: "Testing: Vitest (unit), fast-check (property), Playwright (E2E, visual, a11y via axe-core)". docs/08 §4 notes Playwright's multi-origin and iframe handling is better for testing sandboxed modules. docs/10-testing-performance.md §1 specifies property tests for commands and undo.

## Decision

The test stack consists of Vitest (MIT) for unit tests, fast-check (MIT) for property-based testing, Playwright (Apache-2.0) for E2E, visual regression, and accessibility testing via axe-core (MPL-2.0).

## Consequences

- Vitest provides fast, ESM-native unit testing with hot reload
- fast-check generates random command sequences for property testing undo and command reducers
- Playwright handles multi-origin and iframe testing for sandboxed modules
- axe-core provides WCAG 2.2 AA compliance checking in E2E tests
- Jest is rejected due to slower performance with ESM