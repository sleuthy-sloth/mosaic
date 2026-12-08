# ADR 0008 - Local accounts and server-side sessions; no JWT in browser storage

Status: Accepted

## Context

docs/08-security.md §13.2 specifies: passwords use argon2id; sessions are random 256-bit tokens with only SHA-256 stored; cookies are `HttpOnly; Secure; SameSite=Lax`. Idle expiry 14 days sliding, absolute 60 days. Password change revokes all other sessions. docs/07-data-api.md §3.1 shows the sessions table with token_hash, no JWT. docs/08 §13.2 explicitly states "No JWTs in browser storage. No tokens in URLs, except the share token."

## Decision

Local accounts with argon2id password hashing. Server-side sessions stored in Postgres with HttpOnly Secure SameSite=Lax cookies. No JWT in browser storage (localStorage, sessionStorage, or IndexedDB).

## Consequences

- Sessions cannot be stolen via XSS (HttpOnly)
- CSRF protection via SameSite=Lax plus X-Mosaic-Request header
- Session revocation is immediate (password change, sign out everywhere)
- No client-side token management complexity
- Share tokens remain the only URL tokens, scoped to read-only snapshots