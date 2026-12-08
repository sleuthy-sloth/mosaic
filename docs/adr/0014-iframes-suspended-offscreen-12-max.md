# ADR 0014 - Third-party iframes suspended offscreen; 12 live maximum per canvas

Status: Accepted

## Context

docs/05-architecture.md §2.3 states: "Offscreen iframe modules are **suspended**: the iframe is removed and state is kept by the host. On return to viewport the iframe is recreated and receives `resume` with state. Maximum 12 live iframes per canvas; the 13th visible one shows a 'Pause to load' placeholder." docs/05 §2.3 also mentions third-party iframes are headless and never painted. docs/08 §4.3 confirms: "Positioned 1×1 offscreen rather than `hidden`. Zero-size or `display:none` frames are throttled or frozen by some engines."

## Decision

Third-party iframes are suspended when offscreen: the iframe is removed from the DOM, state is preserved by the host, and the iframe is recreated and resumes when brought back to viewport. Maximum 12 live iframes per canvas; the 13th visible instance shows a "Pause to load" placeholder. Iframes are positioned 1×1 offscreen (not hidden via display:none or width/height:0) to avoid engine throttling.

## Consequences

- Memory is preserved on devices with limited resources (Pi 5, mobile)
- Frame count is not a hard limit; canvas can have many instances, only 12 active at once
- The 13th visible iframe shows a placeholder, not a broken layout
- Suspension is never a reason to lose state; the host owns durable state
- `onSuspend` must not perform network I/O; the host does not wait for it