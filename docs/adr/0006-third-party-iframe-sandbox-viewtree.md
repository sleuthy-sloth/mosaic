# ADR 0006 - Third-party modules in cross-origin sandboxed iframes; first-party in-process; view tree as module UI contract

Status: Accepted

## Context

docs/08-security.md §4 specifies cross-origin sandboxed iframes with `sandbox="allow-scripts"`, opaque origin, nonce handshake + MessageChannel port, and headless positioning. docs/06-modules-plugins.md §5.1-5.3 defines two execution classes: first-party in-process React components, third-party in sandboxed iframes rendering view trees. docs/06 §9 states the view tree is the module UI contract — serialisable, host-known component vocabulary, no arbitrary HTML/CSS.

## Decision

Third-party modules run in cross-origin sandboxed iframes (sandbox="allow-scripts", opaque origin, nonce handshake + MessageChannel port, headless 1×1 offscreen positioning). First-party modules run in-process. The view tree is the module UI contract — third-party modules emit view trees of host-known components, never markup.

## Consequences

- Third-party code has no DOM access, no cookies, no ambient credentials, no network except through proxy
- Theme, accessibility, and isolation guarantees are enforceable for community code
- Community modules look like Mosaic; cannot make arbitrary-looking UI
- A module needing more than the vocabulary can be first-party or wait
- First-party modules share the host bundle but are lint-enforced at the SDK boundary