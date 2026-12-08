# 08 — Plugin Security Model

Deliverable 11. Plugin security is an architectural concern, not a feature. The contract that plugins run against is in [06](06-modules-plugins.md); the storage rules they touch are in [07](07-data-api.md); the tests that prove this document are in [10 §3](10-testing-performance.md#3-security-tests).

Stance: **third-party code is untrusted by default, and it is given no ambient authority.** Every capability is explicit, granted by a person, bound to a version, and checked by the server on every call. The client is never the enforcement point.

---

## 1. Principles

1. **Default deny.** A plugin can do nothing that is not in its granted capabilities. A grant is a decision by the workspace owner, recorded server-side.
2. **Enforce on the server.** The sandbox, the CSP and the UI are defences in depth. The capability check and the proxy policy are on the server, so a compromised client cannot widen access.
3. **No ambient authority.** Plugin code has no cookies, no session, no DOM of the host, no storage of other modules, and no network except through the proxy.
4. **Plugins render through the host.** They send a view tree of host-known components. They cannot send markup, styles or scripts that the host would execute.
5. **Secrets are used, not read.** A plugin can cause a credential to be sent to one declared host; it cannot obtain the credential.
6. **Fail closed.** Missing grant, failed integrity check, unknown RPC method, unparseable message, unreachable policy service: the operation is refused, and the user is told which feature is off.
7. **Plugins do not get more trust by being signed.** Signing establishes who published a bundle and that it did not change. It does not widen what the bundle may do. Capabilities are the only currency of authority.

---

## 2. Threat model

### 2.1 Assets

| Asset | Class | Why it matters |
|---|---|---|
| Account credentials and sessions | D4 identity | Full control of the workspace server |
| Third-party credentials (API tokens, feed passwords) | D3 credentials | Access to external accounts; money in one case |
| Workspace content (notes, tasks, events, articles) | D2 personal data | Privacy; the core value |
| Internal network topology (check targets) | D2 personal data | Map of the owner's home or office network |
| Workspace layout and structure | D1 low | Integrity matters more than secrecy |
| Server availability | — | A self-hosted instance is someone's dashboard |
| Telemetry | D5 | None is collected, by design |

### 2.2 Actors

| Actor | Capability | Typical goal |
|---|---|---|
| **Malicious plugin author** | Writes and publishes code; can request any capability declared in a manifest | Exfiltrate notes or credentials; phish the user through UI; mine or attack the LAN |
| **Compromised legitimate plugin** | Publishes a good plugin, then ships a malicious update | As above, via the update path |
| **Hostile content source** | Controls a feed, a web page the proxy fetches, or an image URL | Script injection into the host (classic feed-body XSS); tracking; SSRF |
| **LAN attacker** | Can reach the server if it is exposed beyond the home network | Account takeover; SSRF through the proxy |
| **Malicious bundle sender** | Sends a workspace file or a share link | Import-time attack: oversize, prototype pollution, hostile references |
| **Curious viewer of a shared link** | Read-only access to a snapshot | Enumerate hidden data; crawl |
| **Careless owner** | Grants broadly, exposes the port to the internet, loses the secret key | Harm through configuration rather than attack |

### 2.3 Threats and mitigations

| # | Threat | Primary mitigation | Section |
|---|---|---|---|
| T1 | Plugin reads the host DOM or a neighbouring module | Opaque-origin sandboxed iframe; no shared DOM | §4 |
| T2 | Plugin reads cookies or the session | Opaque origin; separate registrable domain; `SameSite=Lax` | §4, §13 |
| T3 | Plugin exfiltrates entities it was granted | Entity grants are the stated purpose; the review and install prompt name them; grant combinations with network are flagged | §7, §8 |
| T4 | Plugin sends data to an arbitrary host | Proxy with host allowlist per grant; CSP `connect-src 'none'` inside the sandbox | §6 |
| T5 | Plugin reaches the LAN or cloud metadata through the proxy (SSRF) | Address deny-list for plugins; DNS pinning; redirect re-check | §6 |
| T6 | Plugin uses a secret it was not bound to, or reads it | Secrets injected server-side for one host; never returned | §5 |
| T7 | Plugin forges another module's identity | Identity derived from the authenticated RPC session on the server | §3.5 of [07](07-data-api.md#5-state-isolation-in-storage) |
| T8 | Plugin deceives the user (fake password prompt, fake system dialog) | View tree has no overlays; `ui.confirm` is host-rendered; no full-screen components; no external links without host confirmation | §9 of this doc, §3 of [06](06-modules-plugins.md#3-the-render-context) |
| T9 | Plugin exhausts CPU, memory, storage or messages | Quotas, rate limits, watchdog, iframe destruction | §10 |
| T10 | Malicious update after the user trusted the plugin | Version pinning; updates are user-initiated; new capabilities require a fresh grant | §8 |
| T11 | Hostile feed or web content injects script into the host | Sanitiser for all remote HTML; remote images off by default; links with `noopener noreferrer` | §12 |
| T12 | Import of a hostile bundle | Size and depth caps; key rejection; referential validation; no auto-install | §4.1 of [07](07-data-api.md#41-import-validation-in-order-stops-at-first-failure-with-a-line-level-error) |
| T13 | Share link enumeration or leakage | 256-bit token, hashed at rest, revocable, `no-store`, `noindex`, rate-limited, read-only, no module state or entity bodies | §13 |
| T14 | Account takeover on an exposed server | Argon2id, rate limits, session rotation, setup closed after first user | §13 |
| T15 | Supply-chain compromise of a first-party dependency | Lockfile, dependency review, no install scripts, SBOM and signed images | §14 |
| T16 | Secret key loss or theft | Key in a 0600 file, outside the database; documented loss consequence; rotation by `key_id` | §5 |

---

## 3. Trust tiers

| Tier | Who | Code location | Authority | Review |
|---|---|---|---|---|
| **T0 Host** | Core app and server | Same release | Everything the server holds | Maintainers; CI gates; security review on engine, auth, proxy, sandbox changes |
| **T1 First-party modules** | Modules in `packages/modules` | In-process, same bundle | The SDK surface, checked by lint and by server capability checks | Code review; same CI as host |
| **T2 Third-party, installed by URL or file** | Anyone | Sandbox | Only grants the workspace owner accepted | None beyond the install prompt and integrity hash |
| **T3 Third-party, from the static index (P1)** | Anyone who passed index review | Sandbox | As T2 | Automated scans, manual review of network and write capabilities, signature |

T2 is the default risk surface and the one this document is most concerned with. The product's honest position is that T2 is "installed by the owner, at the owner's risk, with the capabilities shown", and the install screen says so.

First-party modules are trusted as the host is trusted. A first-party module with a bug can still leak entities it can read; the mitigation is review and the same capability checks the sandbox uses, applied to them too.

---

## 4. Sandbox specification

### 4.1 Why an iframe, and why not a Worker

Third-party code runs in an `<iframe>` with `sandbox="allow-scripts"` (no `allow-same-origin`). The iframe's origin is opaque, so it has no access to the host's storage, cookies, or DOM, and its `fetch` carries no ambient credentials.

A Web Worker was considered because it has no DOM and is cheaper. It was rejected for a specific reason: a Worker created from the host origin inherits that origin, so its `fetch` to `/api/v1` would carry the session cookie, and the host's CSP would permit it. Making a Worker opaque requires a `blob:` URL, which still inherits the creator's origin for cookies. An opaque-origin iframe is the only primitive available that removes ambient credentials in every browser.

### 4.2 Origin

- Third-party bundles are served from `MOSAIC_SANDBOX_ORIGIN`, a **different registrable domain** from the main app (for example `mosaic-modules.example` for `mosaic.example`). A subdomain would be same-site, so `SameSite=Lax` cookies would still be sent on same-site requests from the sandbox, which is what we need to prevent.
- **This rule is enforced at boot, not just documented.** On startup the host computes the registrable domains of `MOSAIC_PUBLIC_URL` and `MOSAIC_SANDBOX_ORIGIN` (public-suffix list, bundled). If they are equal, or the origins are identical, the host refuses to enable third-party modules and logs the reason in plain words. The installer ([11 §2.3](11-deployment-opensource.md#23-installer)) runs the same check on the hostnames it is given and says so at input time.
- If `MOSAIC_SANDBOX_ORIGIN` is not configured, third-party modules are **disabled** with a clear message. First-party modules work. The Compose file (see [11 §2](11-deployment-opensource.md#2-container-and-compose)) documents the second hostname and the reverse-proxy rule for it.
- The sandbox origin serves only plugin bundles and the sandbox runtime. It has no API routes and no login page. The app enforces this per request: a request whose `Host` header is the sandbox hostname but whose path is not `/r/*` or `/healthz` is answered with 404 before any routing. There is a test for it ([10 SEC-56](10-testing-performance.md#31-sandbox-and-isolation)).

### 4.3 The iframe

```html
<iframe
  sandbox="allow-scripts"
  referrerpolicy="no-referrer"
  allow=""
  title="Module runtime: Tide Forecast"
  src="https://mosaic-modules.example/r/<bundleSha256>/index.html#n=<nonce>"
  width="1" height="1" style="position:absolute; left:-9999px; top:-9999px; border:0;"></iframe>
```

- No `allow-same-origin`, `allow-forms`, `allow-popups`, `allow-top-navigation`, `allow-modals`, or `allow-downloads`.
- The nonce in the URL fragment is the handshake secret of §4.5. It is per instance, never logged.
- **Positioned 1×1 offscreen rather than `hidden`.** Zero-size or `display:none` frames are throttled or frozen by some engines, which turns a healthy module into a false "stopped responding". A 1×1 frame offscreen is painted-but-invisible in every target browser. The heartbeat tolerance is part of the per-browser test matrix.
- **Headless by design.** Modules render through the view tree in the host DOM ([06 §9](06-modules-plugins.md#9-sandbox-protocol-third-party-modules)), so the iframe never needs to be scaled, painted or focused. This removes the Safari scaled-iframe concern for third-party modules: that risk (R-07 in [12](12-risks-decisions.md)) now applies only to host-rendered content under zoom.
- Each headless iframe is still a browsing context and costs memory. The live-iframe cap of 12 per canvas ([05 §2.3](05-architecture.md#23-the-known-costs-of-this-choice-and-how-they-are-managed)) applies.

### 4.4 Headers served on the sandbox origin

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'none'; script-src 'self'; connect-src 'none'; img-src 'self' blob:; style-src 'none'; frame-ancestors <public origin, generated from config>; base-uri 'none'; form-action 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `Cross-Origin-Resource-Policy` | `cross-origin` (the bundle must be loadable by the opaque iframe) |
| `Cross-Origin-Embedder-Policy` | `require-corp` (where the main app needs it; otherwise omitted) |
| `Cache-Control` | `public, max-age=31536000, immutable` (content-addressed by hash) |

`connect-src 'none'` means the module code cannot open network connections at all. All network use goes through RPC to the host and then the proxy. This is defence in depth: even if the RPC layer had a bug, the browser would refuse a direct request.

`img-src 'self' blob:` allows the module to render images only from its own bundle or from blobs the host hands it. Remote images are fetched by the host through the proxy and passed as blobs.

`frame-ancestors` is generated from `MOSAIC_PUBLIC_URL` at boot; it is never a hardcoded example value in the shipped configuration.

### 4.5 RPC handshake and channel

The host and the module communicate over `postMessage` with a typed envelope: `{ v: 1, id, kind: 'call' | 'reply' | 'event', method, payload }`.

**Origin identity is established by the handshake, not by reading `event.origin`.** A sandboxed iframe's origin is opaque (`"null"`) in every browser, so a string comparison carries no information and a per-browser test of it would test nothing. The handshake:

1. The host embeds a per-instance nonce in the bundle URL fragment (§4.3).
2. The module's first message must be `{kind:'call', method:'hello', payload:{nonce}}` and must arrive with `event.source === iframe.contentWindow`.
3. On a correct nonce, the host opens a `MessageChannel` and transfers one port to the iframe. All subsequent traffic flows on that port.
4. Messages arriving on any other port, from any other window, or before the handshake are dropped and counted. A second iframe replaying the handshake with a wrong or reused nonce is refused.

This behaves identically in Chromium, Firefox and WebKit, and the security tests assert the real attacks: foreign-port message, replayed handshake, wrong nonce.

Host checks on every inbound message, in this order:
1. Arrived on the instance's transferred port, and the channel is open.
2. Envelope parses against the schema; unknown `v` is dropped.
3. `method` is in the allowlist **and** its required capability is granted for this instance's plugin and version.
4. Payload parses against the method's schema and size limit (256 KB).
5. Rate limit (§10).

Outbound: the host never sends a value the module is not entitled to, and it strips the `theme` payload to the token subset ([04 §4.3](04-design-system.md#43-module-theming-rules)).

### 4.6 View tree validation

The view tree is data. The host validates it against a schema (`packages/schema`):

- Node types from the fixed vocabulary only: `Stack`, `Row`, `Text`, `Heading`, `Button`, `IconButton`, `List`, `ListItem`, `Field`, `Select`, `Toggle`, `Chart`, `Table`, `Empty`, `Error`, `Image`, `Progress`, `Badge`.
- `Text` is plain text or a restricted Markdown subset (no HTML, no links except to `https:` with host-rendered confirmation for external navigation).
- `Image` sources: `blob:` handles issued by the host, or nothing.
- Maximum depth 24, maximum nodes 2,000, maximum serialised size 512 KB.
- Any unknown property is dropped; any unknown node type fails the render with the module's error state.
- Event handlers are IDs that map to declared commands. The view tree cannot contain code.

---

## 5. Secrets and credentials

### 5.1 Storage

- Secrets are encrypted at rest with AES-256-GCM. The 32-byte key is supplied as `MOSAIC_SECRET_KEY_FILE`, generated by the installer into a file with mode 0600 outside the database volume. It is never logged, returned by any API, or included in exports.
- Each secret has a `key_id` so the key can be rotated: new writes use the new key; a background job re-encrypts older ciphertexts and then the old key can be removed.
- **Losing the key loses the secrets.** The self-host documentation says this in the first paragraph of the backup section, and the installer prints a reminder to back up the key separately from the database.

### 5.2 Binding a secret to a plugin

A plugin declares the secrets it could use, not their values:

```json
"secrets": [
  { "name": "tide_token", "description": "Your Tide API token", "header": "Authorization", "scheme": "Bearer", "hosts": ["api.tide.example"] }
]
```

At install, the user chooses which workspace secret, if any, fills each declaration, and the binding is stored in `plugin_secret_bindings` ([07 §3.8](07-data-api.md#38-plugins-grants-secret-bindings-and-secrets)). A binding is `(plugin, version range, secret name, header, scheme, host pattern)` and references the actual secret row, so deleting or rotating a secret invalidates every binding that used it.

When the module calls the proxy with `secretRef: "tide_token"`:
- The server checks that the binding exists and the target host matches its pattern.
- It decrypts the secret, injects the header on the outbound request, and discards the plaintext.
- The response is returned to the module. Response headers that echo the credential are stripped.

The module never receives the value, so a malicious plugin cannot copy it. It can still make authorised requests to the bound host with it, which is the intended use and is why the install prompt names the host.

### 5.3 What never receives a credential

Module code, the view tree, the RPC layer, logs (headers are redacted by name: `authorization`, `cookie`, `set-cookie`, `x-api-key`, and any header whose name contains `token`, `key` or `secret`), exports, import, and the client's IndexedDB.

### 5.4 Credentials for first-party modules

Feed and check credentials for first-party modules use the same secret store and the same proxy path. First-party code has no special access to ciphertext or keys.

---

## 6. Network access

### 6.1 Single path

All outbound requests from modules, first-party and third-party, go through `POST /workspaces/:id/proxy/fetch`. The sandbox cannot make any other request (§4.4). The proxy is the only code in the system that makes arbitrary outbound HTTP, and it is the most heavily tested component ([10 §3](10-testing-performance.md#3-security-tests)).

The calling instance is derived from the authenticated session (the RPC bridge for third-party, the session itself for first-party); a client-supplied `instanceId` is a consistency check, not an identity ([07 §5](07-data-api.md#5-state-isolation-in-storage)). Proxy policy (grants, secret bindings, rate limits) is looked up on the derived identity.

### 6.2 Policy for plugins (T2 and T3)

| Control | Rule |
|---|---|
| Scheme | `https` only |
| Host | Must match a `network.fetch:<pattern>` grant the owner accepted. Patterns: exact host or `*.host`; no bare wildcards; no IP literals in any encoding (decimal, octal, hex, or IPv6 compressed forms of them) — URLs are canonicalised before matching |
| Credentials in URL | Rejected |
| Resolved address | Resolved by the server; the address is checked against the deny-list **before** connecting (§6.3); the connection is made to the checked IP with the original `Host` header, so DNS cannot change between check and connect. The same resolve-check-pin function serves §6.5, with `allow_private` as the only difference |
| Redirects | Followed up to 3 hops; each hop re-runs the host and address checks; a hop to a different host requires that host to match a grant |
| Timeout | 10 s total |
| Response size | 1 MB; streamed and cut off at the limit |
| Content types | `application/json`, `application/rss+xml`, `application/atom+xml`, `application/xml`, `text/plain`, `text/csv`, `text/calendar` |
| Request headers | Allowlist: `accept`, `accept-language`, `content-type`, `if-none-match`, `if-modified-since`, plus the secret header when bound. `cookie` is never sent. |
| Response headers | `set-cookie` is dropped. Only `content-type`, `etag`, `last-modified`, `content-length` pass to the module. |
| User agent | Fixed `Mosaic/<version> (+https://…)` |
| Rate | 60 requests per minute per instance; 300 per minute per host across instances |
| Caching | The proxy caches GET responses per instance with `ETag` and `Cache-Control` honoured, capped at 24 h |

### 6.3 Address deny-list (plugins)

Refused for plugins, checked on every resolved address, IPv4 and IPv6:

- Loopback: `127.0.0.0/8`, `::1`
- Private: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`
- Link-local, including cloud metadata: `169.254.0.0/16`, `fe80::/10`
- Unique local: `fc00::/7`
- Carrier-grade NAT: `100.64.0.0/10`
- Unspecified and multicast: `0.0.0.0/8`, `224.0.0.0/4`, `ff00::/8`
- IPv6 transition and documentation ranges: `64:ff9b::/96` (NAT64), `2002::/16` (6to4), `2001::/32` (Teredo), `2001:db8::/32` (documentation; never a real target)
- Reserved: `198.18.0.0/15` (benchmarking), `192.0.0.0/24` (IETF protocol assignments)
- IPv4-mapped IPv6 addresses are unwrapped and checked as IPv4; 6to4 and NAT64 embedded IPv4 addresses are unwrapped and checked as IPv4 too.

Non-canonical host forms are rejected before resolution: decimal (`http://2130706433/`), octal, and hex IP encodings, and URLs whose host contains mixed encodings.

Plugins cannot reach the owner's LAN. This is deliberate: a community plugin should not be able to scan a home network through the owner's server.

### 6.4 First-party exception (Server status)

The Server status module exists to watch LAN services, so it needs private addresses. The exception is narrow:

- It applies only to `check_targets` (the scheduled-check subsystem, [07 §3.9](07-data-api.md#39-versioning-sharing-server-checks-migrations)), not to the general proxy.
- It is opted into per target by the owner (`allow_private = true`). A plugin cannot set this field; the column is not in any plugin RPC method.
- Checks are limited to `http` and `tcp` kinds, minimum interval 30 s, a 5 s default timeout, and a 200-character result detail. They cannot send request bodies or custom headers. HTTP checks use **GET only**, and a URL with a query string is rejected (a GET to an internal admin endpoint with query parameters can trigger actions; the schedule-and-probe path does not need one).
- For private targets, `status_code` and `detail` are **redacted in everything the module, the share snapshot or `Source.lastStatus` can see**; they are visible only in the host's checks UI. A private check reports ok/latency to modules.
- The UI labels private targets as "On your network" so the owner can see which checks reach inside.

### 6.5 Feeds and remote content (first-party)

Feed and article fetching uses the general proxy policy (public addresses only), through the same resolve-check-pin function as §6.2. Feeds that resolve to private addresses are refused with a plain message: "This feed is on a private network. Server status can check private addresses; feeds cannot."

### 6.6 Upstream terms

Weather and feed providers have their own terms and rate limits. The host is responsible for honouring caching and attribution requirements. Before public release, each first-party upstream is checked against its current terms (tracked in [12](12-risks-decisions.md)).

---

## 7. Data access and cross-module communication

### 7.1 Entities

- Read and write are granted per kind (`entities.read:Task`, `entities.write:Task`). A grant covers all entities of that kind in the workspace. Field-level filtering is P2; this is stated in the capability prompt ("Read all your Tasks").
- Write is checked on every command. A plugin with write access can trash entities of the kind; trash is recoverable for 30 days, and the user can see who (which instance) changed what in the activity list.
- Combinations are flagged at install: **read of an entity kind plus any network grant** is shown with an explicit warning ("This module can read your Tasks and send data to api.example.com"). This is the single most important exfiltration path and the warning is not optional.

### 7.2 Module state

Never readable by another module. The server derives the instance from the session on every RPC-originated command (T7).

### 7.3 Ports and ambient context

- Data crosses modules only through bindings the user drew, or through `drops-to`/`reveals` gestures the user made, or through ambient context the user's selection publishes.
- A plugin's output port emits only when its declared value type matches; the host checks the type of each emission.
- Ports carry values, not handles. A receiving module cannot call back into the emitting module.
- **Ambient context is a capability surface.** Publishing requires `context.write` (declared per context port, prompt: "Share what you select with other modules"); reading it is part of the `context.get` API and is limited to the keys the module declares it honours ([06 §3](06-modules-plugins.md#3-the-render-context)). Third-party modules can read ambient context only if they declare a context-honouring input; the validator checks the declaration matches the ports.

### 7.4 What is deliberately impossible

- Module A calling a method of module B.
- Module A subscribing to module B's storage or state.
- Module A reading a binding's other end.
- A plugin enumerating installed plugins or their instances, except the count of its own bound ports.

---

## 8. Permissions, grants and version compatibility

### 8.1 The install prompt

The prompt is generated from the manifest, not from the plugin's description:

- Plugin name, publisher, version, bundle hash (first 12 characters, with "Copy full hash").
- Each capability in plain words ([06 §7](06-modules-plugins.md#7-capabilities)), with its toggle, default off for network and write, on for the module's own storage.
- The flagged combinations (§7.1) in a warning block.
- Declared secrets, with the host each is sent to.
- A sentence stating the risk: "Third-party modules run in a sandbox and can only do what you allow here. They are not reviewed by Mosaic unless listed in the index."
- Install is disabled until at least the module's required capabilities are answered.

### 8.2 Grants

- Grants are rows in `plugin_grants`, scoped to a workspace, and carry `granted_for_version`.
- The server evaluates grants on every call. There is no client-side cache of grant decisions beyond one second, so revocation takes effect at once.
- Revoking a grant does not uninstall the plugin. The affected feature shows "Not allowed by your settings" with a button to review.

### 8.3 Updates

- Updates are never automatic. The user sees the new version, its changelog, and a capability diff.
- A new capability requires an explicit grant. Until then the module runs without it and reports which feature is off ([06 §10.3](06-modules-plugins.md#103-module-version-pinning-and-updates)).
- A major version change is treated as a new install: grants are re-decided.
- Removed capabilities are dropped silently.

### 8.4 Compatibility

- The manifest declares `apiVersion` and the host refuses to load a module whose `apiVersion` it does not support.
- Engine and SDK changes that alter the RPC allowlist are minor-version changes in the SDK and are listed in its changelog; the host's allowlist is generated from the same table the SDK uses.

---

## 9. The financial and credential module problem

The brief names "financial summaries" as a candidate module. This document recommends that **no financial module is built before 2.0**, for four reasons:

1. **The data is high-consequence.** A bug that shows the wrong balance, or a leak of account data, causes harm the product cannot undo.
2. **The integration patterns are the dangerous ones.** Bank and brokerage connections use aggregator tokens or screen scraping. Both require storing credentials with high privilege, and aggregator terms restrict where and how they may be held.
3. **Sandboxed community code must never see it.** Any financial module is first-party only, and even then it does not run with network grants on account data.
4. **Mosaic's trust position is not yet established.** A product that asks for bank logins in its first year would be judged on the one incident it cannot survive.

Acceptable interim design, when the time comes (v1.x at the earliest):
- Manual entry or CSV import only. No connection to accounts.
- Values are displayed, never computed into decisions.
- The module is first-party and its data is excluded from the default export unless the owner opts in.

A future connected version requires: an aggregator-free or read-only method where available, a separate security review, a threat model of its own, and a written statement of what happens to stored tokens on uninstall.

---

## 10. Resource limits

| Resource | Limit | Enforcement |
|---|---|---|
| Message size (RPC) | 256 KB | Host drops and counts |
| Message rate per instance | 200 per second; queue to 1,000, then suspend | Host |
| Malformed messages | 50 per minute, then suspend | Host |
| Handler execution | 50 ms soft budget per message | Host measures; repeated overruns mark the instance degraded |
| Heartbeat | Reply within 5 s of a 1 s ping | Host; no reply → iframe destroyed and instance "stopped responding"; tolerance is verified per browser ([§4.3](#43-the-iframe)) |
| CPU loop | Not preventable inside an iframe on every browser | Mitigation is destruction of the iframe; see note below |
| Memory (state) | 256 KB | Server |
| Memory (storage) | 5 MB | Server |
| View tree | 512 KB, 2,000 nodes, depth 24 | Host validation |
| Network | 60 per minute per instance; 1 MB response; 10 s timeout | Proxy |
| Entity writes | 30 per second per instance | Server |
| Live iframes | 12 per canvas | Host scheduler |
| Crash loop | 3 failures in 5 minutes → stop until user restarts | Host |

**Note on CPU.** Browsers do not guarantee that a cross-origin iframe runs in a separate process on every platform. A tight loop in a plugin can therefore freeze the tab on some browsers. The host's watchdog detects the unresponsive heartbeat and removes the iframe, which terminates the loop in every browser we target. The residual risk is a brief UI freeze before detection (up to about 5 s). This is recorded as R-05 in [12](12-risks-decisions.md) and is the main argument for the review process in §11.

---

## 11. Plugin review and distribution

### 11.1 Install from URL or file (v1.0)

No review. The install prompt (§8.1) is the only control, and the documentation says plainly that the owner is responsible. This is acceptable for a self-hosted single-user product where the owner is the operator. The README says the same thing in the same words: v1.0 third-party modules are self-asserted code with a permission prompt, not reviewed code.

### 11.2 Static index (v1.1)

An index file in a public repository lists plugins with: manifest URL, bundle URL, bundle hash, publisher key ID, declared capabilities, review status, and revocation status. The app fetches `index.json` (ETag-cached) and shows listed plugins with a review badge.

Review for a listing:
1. **Automated:** manifest validation; bundle has no `eval`, `new Function`, or dynamic import of remote URLs; no obvious secret strings; dependency licences checked; bundle size limit 2 MB.
2. **Capability review:** every network grant justified against the stated purpose; every entity write justified; combinations (§7.1) reviewed.
3. **Manual:** a maintainer reads the source of the module's non-generated code and runs it in the test harness with the granted capabilities.
4. **Signature:** the bundle is signed with the publisher's Ed25519 key, registered in the index. The signature proves provenance; it does not raise the trust tier.
5. **Re-review:** any change to capabilities or bundle hash requires re-review. Index entries pin the hash.

### 11.3 Revocation

The index carries a revocation list. On fetch, the app disables revoked versions in all workspaces, shows the reason, and keeps data. Revocation is separate from uninstall so the owner's data is not destroyed by a maintainer decision.

### 11.4 Limits of review

Review finds obvious problems and bad designs. It does not find well-hidden logic bombs, and it does not scale to a large catalogue. The index stays small by design, and the sandbox is the real control; review is a filter on top.

---

## 12. Hostile content

- **Remote HTML** (feed bodies, article summaries): sanitised with an allowlist sanitiser on the server before storage, and again on render. Scripts, event handlers, `style` attributes, `iframe`, `object`, `embed`, `form`, `svg` and `math` are removed. Links are rewritten to open with `rel="noopener noreferrer"` and go through an external-navigation confirmation. The sanitiser library is chosen by ADR ([12 UD-04](12-risks-decisions.md#3-unresolved-decisions)); the requirement is the allowlist, not the library.
- **Remote images:** not loaded by default in the Reading panel. "Load images" fetches through the proxy and the browser sees a same-origin URL, so the owner's IP and user agent are not sent to the publisher. This is a privacy default and a cheap defence against tracking pixels.
- **SVG:** module icons are sanitised (no scripts, no external references, 8 KB limit) at install ([04 §8](04-design-system.md#8-iconography)). SVG from remote sources is never rendered as an image in the host origin.
- **Markdown in notes:** rendered by the host with the same sanitiser. No raw HTML, no images from arbitrary hosts, no `javascript:` links.
- **Text in plugin view trees:** plain text escaped by the component, never parsed as HTML.

---

## 13. Host hardening

### 13.1 Content Security Policy (main app)

```
default-src 'self';
script-src 'self';
style-src 'self';
img-src 'self' data: blob:;
font-src 'self';
connect-src 'self' wss://<public origin>;
frame-src <sandbox origin>;
frame-ancestors 'none';
base-uri 'none';
form-action 'self';
object-src 'none';
upgrade-insecure-requests;
```

`connect-src` names the WebSocket origin explicitly, because `'self'` has not covered `wss:` consistently in older WebKit. The policy is generated from `MOSAIC_PUBLIC_URL` and `MOSAIC_SANDBOX_ORIGIN` at boot. No inline scripts or styles. Trusted Types enforced where supported. `Referrer-Policy: strict-origin-when-cross-origin` on the app and `no-referrer` on share pages ([07 §7.2](07-data-api.md#7.2-endpoints)). A `Permissions-Policy` header denies camera, microphone, geolocation, payment and USB on both origins. `X-Frame-Options: DENY` for browsers that ignore `frame-ancestors`.

### 13.2 Sessions and authentication

- Passwords: argon2id. Parameters are tuned on the Raspberry Pi 5 reference hardware to stay under roughly one second per hash; the OWASP minimum profile is the floor, not the target. Parameters are stored in the PHC string so they can be raised later.
- Password rules: minimum 12 characters, checked against a breached-password list offline (a bundled, hashed list, not a live API).
- Setup: `POST /setup` is available only while no user exists; it is a single transaction with a uniqueness constraint.
- Login: 5 attempts per minute per IP and 20 per hour per account; the response time is equalised for unknown users.
- Sessions: random 256-bit token; only its SHA-256 is stored; cookie `HttpOnly; Secure; SameSite=Lax; Path=/`. Idle expiry 14 days (sliding), absolute 60 days.
- A password change revokes all other sessions. Session list and "sign out everywhere" are in Settings.
- No JWTs in browser storage. No tokens in URLs, except the share token, which is only ever in the share URL.

### 13.3 CSRF and origin checks

- Mutating routes require `X-Mosaic-Request: 1` (a non-simple header, so a cross-site form cannot send it without a CORS preflight, which the server does not allow).
- The `Origin` header must equal the configured public origin on all mutating requests.
- The WebSocket handshake checks `Origin` and requires the session cookie (tested: foreign-origin upgrade and cookie-less upgrade are both rejected).

### 13.4 Shares

- Token: 256-bit random, shown once, stored as SHA-256.
- Read-only snapshot: **structure and static module summaries only** — frames, titles, bindings, each module's declared `summaryMetric` or the host default. No module state, no entity bodies, no secrets, no grants, no check targets, no entities not visible on the canvas ([07 §5](07-data-api.md#5-state-isolation-in-storage)). This is the reconciliation of [03 S12](03-ux-interaction.md#7-screens): a module on a shared link shows its summary, labelled "shared summary", never its cached state.
- Headers: `Cache-Control: no-store`, `Referrer-Policy: no-referrer` (the token lives in the URL), `X-Robots-Tag: noindex, nofollow`.
- Rate limit 60 per minute per token; a token that fails 20 times in an hour is locked out for that IP.
- Revocation is immediate.

### 13.5 Logging

- Structured JSON. Request IDs. No bodies, no module payloads, no entity content, no credentials, no session tokens, no IP addresses at default level. The handshake nonce (§4.5) is never logged.
- Errors are logged with a category and an ID that the UI can show, not stack traces to the client.

### 13.6 Transport

Mosaic serves HTTP inside the container and expects TLS from a reverse proxy. The documented configuration (Caddy) provides certificates automatically. Plain HTTP on a public address is not supported. HSTS is enabled when the public URL is `https`.

---

## 14. Supply chain

- Lockfile committed; installs use `--frozen-lockfile` in CI.
- Install scripts disabled by default; any package that needs one is allow-listed in configuration with a note in the ADR.
- Dependency licences and known-vulnerability scans run on every PR; new direct dependencies require an ADR ([AGENTS.md](../AGENTS.md)).
- Release artefacts: container images are built reproducibly where the toolchain allows, signed with cosign, and published with an SBOM (CycloneDX) and build provenance.
- Automated dependency update PRs are allowed, grouped, and reviewed like any other change; major versions of security-sensitive packages (argon2, the sanitiser, the crypto and proxy stack) require a human review.
- The first-party module SDK and schema packages are published under Apache-2.0 with semver, and the changelog lists any change to the RPC allowlist.

---

## 15. A safe initial plugin model, and the path to an ecosystem

| Phase | Ships | Still excluded |
|---|---|---|
| **v1.0** | Sandbox (§4), view-tree vocabulary, install from URL or file, grants (§8), proxy (§6), secrets binding (§5), resource limits (§10), integrity hash, validator and test harness | Index, signing, third-party secrets beyond one per plugin, live reload |
| **v1.1** | Static index with review, signatures, revocation (§11), dev server with production CSP | Hosted registry, paid listings |
| **v1.2–1.x** | More view-tree components via minor SDK releases; per-entity-field grants; a review queue with more maintainers | Free DOM, server-side plugin code, cross-module APIs |
| **2.0** | Hosted registry with reviewer roles, multi-user grants, possibly WASM for compute-only modules (not UI) | Anything that gives plugins ambient authority |

The principle: **the ecosystem grows by adding reviewed components and capabilities, never by loosening the sandbox.** A plugin that needs more than the vocabulary can be first-party, reviewed in the repository, or wait.

---

## 16. What this model costs

Stated plainly, because the cost is real:

- Plugin authors cannot make arbitrary-looking UI. Community modules will look like Mosaic. That is the point of §13 of [04](04-design-system.md), and it is also a reason some authors will not bother.
- Plugins that need live streaming from third parties must use the proxy, which polls or relays; WebSocket relays from plugins are not in v1.
- The owner must understand grants. The install prompt is designed for this, and the risk is that owners click through it. Mitigation: defaults are off, combinations are flagged, and the Plugins screen shows the risk summary permanently.
- Some legitimate integrations will need a P1 component or capability. That is acceptable: the cost of a slower ecosystem is lower than the cost of a sandbox that can be bypassed.
