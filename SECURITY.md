# Security Policy

## Reporting a vulnerability

**Do not open a public issue for a security problem.**

Report through GitHub's private vulnerability reporting:
**Security → Advisories → Report a vulnerability** on this repository. If you
cannot use the form, contact the maintainers directly and ask for an encrypted
channel.

Include: what you found, how to reproduce it, which component is affected
(sandbox, proxy, auth, sync, import/export, …), and what you believe the
impact is. A proof of concept is welcome; do not exfiltrate or destroy data,
and do not run attacks against instances you do not own.

## What happens next

- **Acknowledgement within 3 working days.**
- **Fix or mitigation plan within 14 days** for high severity findings.
- **Coordinated disclosure within 90 days.** We will publish an advisory with
  the fix (GitHub advisory format, CVE where applicable) and credit you unless
  you prefer otherwise.
- A security release never changes behaviour beyond the fix.

## Scope

In scope: the module sandbox and RPC protocol, the network proxy and its
address policy, capability enforcement, secrets handling, authentication and
sessions, the WebSocket sync channel, workspace import/share endpoints, and
the supply chain of released images.

Out of scope for a bounty-style report: self-XSS in a user's own notes,
missing security headers on a deployment the operator misconfigured, and
anything requiring a compromised host.

## Supported versions

Security fixes ship as patch releases to the current minor and to the previous
minor for 90 days. There are no supported releases yet (pre-code); reports
against the specification documents are still welcome and are triaged the same
way.
