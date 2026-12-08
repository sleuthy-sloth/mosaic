---
name: Plugin security report
about: A community module or plugin does something unsafe or deceptive. NOT for host vulnerabilities — those go to the private channel.
labels: ["plugin-security"]
---

<!-- ⚠️ Host vulnerabilities (sandbox escape, proxy bypass, auth) go to the PRIVATE
     channel: Security → Advisories → Report a vulnerability. Do not describe an
     exploitable host bug in public. This template is for reporting PLUGINS that
     request excessive capabilities, behave deceptively, or misuse granted access. -->

**Plugin:** name / id / version, and where it is distributed from (URL).

**What it does:** the behaviour you observed, in plain words.

**Capabilities it holds:** from the install prompt or the Plugins screen.

**Why that is a problem:** what a user could lose or be deceived about.

**Evidence:** screenshots, or a description of the reproducible behaviour. Do not
paste secret values or session tokens anywhere.

Reports are triaged like security issues: acknowledgement within 3 working days.
A plugin distributed through the static index (v1.1) can be revoked; revoked
versions are disabled on fetch, and owners' data is kept.
