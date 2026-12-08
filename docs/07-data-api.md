# 07 — Data Architecture and API

Deliverables 9 and 10: database schema, and API design. Concepts and contracts are in [05](05-architecture.md) and [06](06-modules-plugins.md); this document gives the physical shapes.

Schema is written as PostgreSQL 16 DDL. Drizzle models in `apps/server` mirror it; the SQL migration files are the source of truth and are reviewed in PRs.

---

## 1. Principles

1. **Postgres is the system of record for committed state.** Every committed change is a row in `commands` with a per-workspace `seq`.
2. **Layout, module state, entities and plugin metadata have separate tables and separate write paths** (D7). A frame move never rewrites a note body.
3. **JSONB only where the schema is owned by a module or plugin:** instance config, module state, entity data, manifests, command payloads. Anything the host owns is relational and constrained.
4. **IDs are UUIDv7**, generated in the application, so they sort by creation time and are safe to generate offline on the client.
5. **Soft delete everywhere a user can delete.** `trashed_at` is set; a purge job removes rows 30 days later. Trashed records never appear in normal queries.
6. **Timestamps** are `timestamptz`, stored in UTC.
7. **Authorisation is in the application layer.** Single-user v1 needs no row-level security; RLS is recorded as defence-in-depth for P1 (multi-user).

---

## 2. Entity overview

```
users 1──* sessions
users 1──* workspaces ──1 workspace_templates? (created_from, nullable)
workspaces 1──* canvases 1──* frames *──1 module_instances 1──1 module_states 0..1── module_state_backups
canvases 1──* groups        frames *──0..1 groups
canvases 1──* bindings  (from_instance/to_instance reference module_instances)
canvases 1──* canvas_revisions
workspaces 1──* entities 1──* entity_links *──1 entities
workspaces 1──* commands
workspaces 1──* workspace_plugins *──1 plugin_versions
workspace_plugins 1──* plugin_grants
workspace_plugins 1──* plugin_secret_bindings 1──1 secrets
module_instances *──1 plugin_versions (by module type, via workspace_plugins)
workspaces 1──* secrets
workspaces 1──* shares
module_instances 1──* module_storage
entities 1──* check_targets 1──* check_results
```

---

## 3. Schema (DDL)

### 3.1 Identity and sessions

```sql
CREATE TABLE users (
  id            uuid PRIMARY KEY,
  username      text NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 1 AND 64),
  password_hash text NOT NULL,                 -- argon2id PHC string
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash    bytea PRIMARY KEY,             -- SHA-256 of the cookie value; raw token never stored
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,          -- sliding idle expiry, capped by absolute expiry (08 §13)
  absolute_expires_at timestamptz NOT NULL,
  user_agent    text CHECK (char_length(user_agent) <= 512)
);
CREATE INDEX sessions_user ON sessions (user_id);
```

### 3.2 Workspaces and canvases

```sql
CREATE TABLE workspaces (
  id             uuid PRIMARY KEY,
  owner_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  glaze          text NOT NULL DEFAULT 'clay'
                 CHECK (glaze IN ('clay','moss','lake','plum','amber','graphite')),
  appearance     jsonb NOT NULL DEFAULT '{}'::jsonb,   -- ground, radius, density, stripe (04 §4.2)
  format_version integer NOT NULL DEFAULT 1,
  seq            bigint NOT NULL DEFAULT 0,            -- last committed command seq
  visibility     text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','link')),
  created_from_template uuid REFERENCES workspace_templates(id) ON DELETE SET NULL,
  trashed_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workspaces_owner_live ON workspaces (owner_id) WHERE trashed_at IS NULL;

CREATE TABLE canvases (
  id           uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  position     integer NOT NULL,                       -- tab order
  revision     bigint NOT NULL DEFAULT 0,              -- layout revision; optimistic concurrency token
  trashed_at   timestamptz,
  UNIQUE (workspace_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE groups (
  id         uuid PRIMARY KEY,
  canvas_id  uuid NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,
  name       text CHECK (char_length(name) <= 120)
);
```

### 3.3 Module instances and frames

```sql
CREATE TABLE module_instances (
  id                    uuid PRIMARY KEY,
  workspace_id          uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  module_type           text NOT NULL CHECK (char_length(module_type) <= 200),  -- reverse-DNS id
  module_version        text NOT NULL,              -- semver at last successful load
  config                jsonb NOT NULL DEFAULT '{}'::jsonb,
  config_schema_version integer NOT NULL DEFAULT 1,
  provenance            jsonb NOT NULL,             -- {"source":"template"|"user"|"import", ...}
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  trashed_at            timestamptz
);
CREATE INDEX module_instances_ws ON module_instances (workspace_id, module_type);

CREATE TABLE frames (
  id            uuid PRIMARY KEY,
  canvas_id     uuid NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,
  instance_id   uuid NOT NULL UNIQUE REFERENCES module_instances(id) ON DELETE CASCADE,
  group_id      uuid REFERENCES groups(id) ON DELETE SET NULL,
  x             integer NOT NULL CHECK (x BETWEEN -1000000 AND 1000000),
  y             integer NOT NULL CHECK (y BETWEEN -1000000 AND 1000000),
  w             integer NOT NULL CHECK (w BETWEEN 1 AND 100000),
  h             integer NOT NULL CHECK (h BETWEEN 1 AND 100000),
  z             integer NOT NULL,
  locked        boolean NOT NULL DEFAULT false,
  mobile_order  integer NOT NULL,
  UNIQUE (canvas_id, z)            DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (canvas_id, mobile_order) DEFERRABLE INITIALLY DEFERRED
);
```

Trashing a module removes its frame row and sets `module_instances.trashed_at`; the command's inverse records the frame geometry, so restore is exact. A frame row always has a live instance.

### 3.4 Bindings

```sql
CREATE TABLE bindings (
  id            uuid PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  canvas_id     uuid NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,
  from_instance uuid NOT NULL REFERENCES module_instances(id) ON DELETE CASCADE,
  from_port     text NOT NULL CHECK (char_length(from_port) BETWEEN 1 AND 64),
  to_instance   uuid NOT NULL REFERENCES module_instances(id) ON DELETE CASCADE,
  to_port       text NOT NULL CHECK (char_length(to_port) BETWEEN 1 AND 64),
  kind          text NOT NULL CHECK (kind IN ('feeds','scopes','drops-to','reveals','shares-time')),
  projection    text CHECK (projection IS NULL OR projection ~ '^[A-Za-z0-9_.]{1,128}$'),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_instance, from_port, to_instance, to_port, kind),
  CHECK (from_instance <> to_instance),
  -- the two instances and the canvas must belong to the binding's workspace
  FOREIGN KEY (from_instance, workspace_id) REFERENCES module_instances (id, workspace_id),
  FOREIGN KEY (to_instance,   workspace_id) REFERENCES module_instances (id, workspace_id),
  FOREIGN KEY (canvas_id,     workspace_id) REFERENCES canvases (id, workspace_id)
);
```

The composite foreign keys require matching `UNIQUE (id, workspace_id)` on `module_instances` and `canvases`; both are added. Port existence and type compatibility are checked by the command layer against the installed manifest version, not by the database, because they depend on plugin content. The database guarantees shape, uniqueness and containment within the workspace.

### 3.5 Entities

```sql
CREATE TABLE entities (
  id             uuid PRIMARY KEY,
  workspace_id   uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('project','task','event','note','article','source')),
  schema_version integer NOT NULL DEFAULT 1,
  data           jsonb NOT NULL CHECK (octet_length(data::text) <= 262144),
  revision       bigint NOT NULL DEFAULT 1,
  provenance     jsonb NOT NULL,                       -- {"moduleId","instanceId","at"}
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  trashed_at     timestamptz
);
CREATE INDEX entities_kind_live ON entities (workspace_id, kind) WHERE trashed_at IS NULL;
CREATE INDEX entities_fts ON entities
  USING gin (to_tsvector('simple', coalesce(data->>'title','') || ' ' || coalesce(data->>'body','')));

CREATE TABLE entity_links (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  from_entity uuid NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  to_entity   uuid NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  relation    text NOT NULL CHECK (relation IN ('refs','about','source')),
  PRIMARY KEY (from_entity, to_entity, relation),
  CHECK (from_entity <> to_entity),
  FOREIGN KEY (from_entity, workspace_id) REFERENCES entities (id, workspace_id),
  FOREIGN KEY (to_entity,   workspace_id) REFERENCES entities (id, workspace_id)
);
CREATE INDEX entity_links_back ON entity_links (workspace_id, to_entity);
```

The `Note.body` limit of 200 KB from [06 §6](06-modules-plugins.md#6-entity-kinds-v1) is enforced by the entity validator; the 256 KB row cap above is the backstop.

`Event` data includes an optional `recurrence` field (RFC 5545 RRULE string plus `exdates`), additive in v1: ICS imports and subscriptions store it, and the calendar module expands occurrences on read. There is no recurrence *editor* in v1; the field exists now because retrofitting a recurring model into shipped `start/end` rows is a breaking change.

`Source.target` (the address a server check probes) is **not** stored in entity data. It lives in `check_targets` (§3.8), so a module that holds an `entities.read:Source` grant never sees internal hosts. [06 §6](06-modules-plugins.md#6-entity-kinds-v1) is corrected to match.

### 3.6 Command log

```sql
CREATE TABLE commands (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  seq          bigint NOT NULL,
  id           uuid NOT NULL,                         -- client-generated; idempotency key, scoped per workspace
  type         text NOT NULL CHECK (char_length(type) <= 100),
  origin       text NOT NULL CHECK (origin IN ('user','module','api','import')),
  instance_id  uuid,
  device_id    uuid,
  payload      jsonb NOT NULL,
  base_revision jsonb,                                -- {"<record>": <revision>} per mutated record
  inverse      jsonb,                                 -- null for non-reversible commands
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, seq),
  UNIQUE (workspace_id, id)                          -- idempotency is per workspace, not global
);
```

- **Idempotency is scoped to `(workspace_id, id)`.** A globally unique `id` collides across workspaces (a workspace restored from trash, or a bundle imported into two instances by the same client), which would make a legitimate retry return the wrong history. The scope prevents that.
- **`base_revision` is persisted** as the concurrency metadata each command carried at submit time. A client catching up from `since` (not just from a snapshot) can tell whether a replayed command still applies, and the [10 §6](10-testing-performance.md#6-state-management-tests) snapshot-equivalence test has the data it needs.
- **`inverse` is stored for replayed commands too.** The local undo stack remains session-scoped ([05 §4.3](05-architecture.md#43-undo-and-redo)) and undo is never applied *to* replayed remote commands; the stored inverse exists so a future "my own command bounced as stale" rebase can reuse it without a second round trip.

Retention: 90 days of commands are kept for catch-up sync. A client further behind than the oldest retained `seq` receives a full snapshot instead (§7.4).

### 3.7 Module state and storage

```sql
CREATE TABLE module_states (
  instance_id   uuid PRIMARY KEY REFERENCES module_instances(id) ON DELETE CASCADE,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  state         jsonb NOT NULL,
  state_version integer NOT NULL,
  revision      bigint NOT NULL DEFAULT 0,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (octet_length(state::text) <= 262144)         -- 256 KB per instance
);

CREATE TABLE module_state_backups (
  instance_id   uuid PRIMARY KEY REFERENCES module_instances(id) ON DELETE CASCADE,
  revision      bigint NOT NULL,
  state_version integer NOT NULL,
  state         jsonb NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);                                                    -- one row: last state before a migration

CREATE TABLE module_storage (
  instance_id uuid NOT NULL REFERENCES module_instances(id) ON DELETE CASCADE,
  key         text NOT NULL CHECK (char_length(key) BETWEEN 1 AND 128),
  value       jsonb NOT NULL,
  bytes       integer NOT NULL CHECK (bytes >= 0),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (instance_id, key)
);                                                    -- quota: 5 MB per instance, summed in the app
```

### 3.8 Plugins, grants, secret bindings and secrets

```sql
CREATE TABLE plugin_versions (
  plugin_id     text NOT NULL,                        -- reverse-DNS
  version       text NOT NULL,                        -- semver
  publisher     text NOT NULL,
  manifest      jsonb NOT NULL,
  api_version   integer NOT NULL,
  bundle_sha256 bytea NOT NULL CHECK (octet_length(bundle_sha256) = 32),
  bundle_path   text NOT NULL,                        -- content-addressed file on the instance volume
  source_url    text,
  installed_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plugin_id, version)
);                                                    -- bundles are stored once per instance, deduplicated by hash

CREATE TABLE workspace_plugins (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  plugin_id     text NOT NULL,
  version       text NOT NULL,
  version_range text NOT NULL,                        -- user-pinned, e.g. '^1.3.0'
  status        text NOT NULL CHECK (status IN ('active','disabled','error')),
  installed_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, plugin_id),
  FOREIGN KEY (plugin_id, version) REFERENCES plugin_versions (plugin_id, version)
);

CREATE TABLE plugin_grants (
  workspace_id        uuid NOT NULL,
  plugin_id           text NOT NULL,
  capability          text NOT NULL CHECK (char_length(capability) <= 200),
  granted             boolean NOT NULL,
  granted_for_version text NOT NULL,                  -- grant is bound to the version it was decided on
  decided_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, plugin_id, capability),
  FOREIGN KEY (workspace_id, plugin_id) REFERENCES workspace_plugins (workspace_id, plugin_id) ON DELETE CASCADE
);

CREATE TABLE plugin_secret_bindings (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  plugin_id     text NOT NULL,
  secret_name   text NOT NULL,                        -- the manifest's declared secret name
  secret_id     uuid NOT NULL REFERENCES secrets(id) ON DELETE CASCADE,
  header        text NOT NULL CHECK (char_length(header) BETWEEN 1 AND 64),
  scheme        text NOT NULL CHECK (scheme IN ('bearer','basic','raw')),
  host_pattern  text NOT NULL CHECK (char_length(host_pattern) <= 255),
  granted_for_version text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, plugin_id, secret_name),
  FOREIGN KEY (workspace_id, plugin_id) REFERENCES workspace_plugins (workspace_id, plugin_id) ON DELETE CASCADE
);
```

`plugin_secret_bindings` is the table the proxy checks `secretRef` against ([08 §5.2](08-security.md#52-binding-a-secret-to-a-plugin)), which previously had no storage shape. A binding is `(plugin, version range, secret name, header, scheme, host pattern)` and references the actual `secrets` row, so rotating or deleting a secret invalidates every binding that used it.

```sql
CREATE TABLE secrets (
  id          uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (name ~ '^[a-z0-9_-]{1,64}$'),
  ciphertext  bytea NOT NULL,                         -- AES-256-GCM
  nonce       bytea NOT NULL CHECK (octet_length(nonce) = 12),
  key_id      text NOT NULL,                          -- supports key rotation
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);
```

### 3.9 Versioning, sharing, server checks, migrations

```sql
CREATE TABLE canvas_revisions (
  canvas_id  uuid NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,
  revision   bigint NOT NULL,
  snapshot   jsonb NOT NULL,                          -- frames, groups, bindings at this revision
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (canvas_id, revision)
);                                                    -- retain last 50 (P1 history); written on coalesced intervals

CREATE TABLE workspace_templates (
  id          uuid PRIMARY KEY,
  owner_id    uuid REFERENCES users(id) ON DELETE CASCADE,   -- null for built-in
  source      text NOT NULL CHECK (source IN ('builtin','user','community')),
  name        text NOT NULL,
  description text,
  bundle      jsonb NOT NULL,                         -- mosaic.workspace/1, structure only
  thumbnail   bytea,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE shares (
  token_hash     bytea PRIMARY KEY,                   -- SHA-256 of the link token
  workspace_id   uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  revoked_at     timestamptz,
  last_viewed_at timestamptz
);

CREATE TABLE check_targets (
  id               uuid PRIMARY KEY,
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  entity_id        uuid NOT NULL REFERENCES entities(id) ON DELETE CASCADE,  -- the Source entity
  kind             text NOT NULL CHECK (kind IN ('http','tcp')),
  target           text NOT NULL CHECK (char_length(target) <= 2048),
  interval_seconds integer NOT NULL CHECK (interval_seconds >= 30),
  timeout_ms       integer NOT NULL DEFAULT 5000 CHECK (timeout_ms BETWEEN 500 AND 30000),
  allow_private    boolean NOT NULL DEFAULT false,   -- owner-set only; never settable by a plugin
  UNIQUE (entity_id)
);

CREATE TABLE check_results (
  target_id   uuid NOT NULL REFERENCES check_targets(id) ON DELETE CASCADE,
  checked_at  timestamptz NOT NULL,
  ok          boolean NOT NULL,
  latency_ms  integer,
  status_code integer,
  detail      text CHECK (char_length(detail) <= 200),
  PRIMARY KEY (target_id, checked_at)
);                                                    -- raw kept 7 days; no rollups in v1

CREATE TABLE migration_log (
  id            bigserial PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  instance_id   uuid REFERENCES module_instances(id) ON DELETE SET NULL,
  module_type   text NOT NULL,
  from_version  integer NOT NULL,
  to_version    integer NOT NULL,
  outcome       text NOT NULL CHECK (outcome IN ('ok','failed','downgrade_refused')),
  error_code    text,
  at            timestamptz NOT NULL DEFAULT now()
);
```

Schema migrations for the database itself are applied by the migration runner at container start, after an automatic `pg_dump` (see [11 §2](11-deployment-opensource.md#2-container-and-compose)).

---

## 4. The workspace bundle (`mosaic.workspace/1`)

The bundle is the portable file. It is plain JSON, UTF-8, canonicalised with RFC 8785 (JCS) before hashing, and validated on import against the `schema` package.

```json
{
  "format": "mosaic.workspace/1",
  "exportedAt": "2026-12-01T09:00:00Z",
  "appVersion": "1.0.0",
  "scope": "structure",
  "workspace": { "name": "My Mosaic", "glaze": "clay", "appearance": { "ground": "dot", "radius": "soft", "density": "comfortable", "stripe": true } },
  "plugins": [ { "id": "dev.example.tide", "version": "1.2.0", "bundleSha256": "…" } ],
  "canvases": [
    {
      "id": "c_01", "name": "Week", "position": 0, "mobileOrder": ["f_01","f_02"],
      "groups": [ { "id": "g_01", "name": "Inbox" } ],
      "frames": [ { "id": "f_01", "instance": "m_01", "group": "g_01", "x": 0, "y": 0, "w": 480, "h": 360, "z": 1, "locked": false } ],
      "bindings": [ { "from": { "instance": "m_02", "port": "article" }, "to": { "instance": "m_03", "port": "article" }, "kind": "feeds" } ]
    }
  ],
  "instances": [
    { "id": "m_01", "moduleType": "io.mosaic.calendar", "moduleVersionRange": "^1.0.0", "configSchemaVersion": 1, "config": { "view": "week" } }
  ],
  "data": null,
  "integrity": { "algorithm": "sha256", "value": "…" }
}
```

Rules:
- `scope: "structure"` (default) excludes `data`. `scope: "data"` includes `data: { entities, moduleStates }` and the export dialog warns that the file contains personal data.
- **Never exported:** `secrets`, `plugin_grants` (grants are decisions about one installation), `plugin_secret_bindings`, `sessions`, `shares`, `check_targets` (addresses on the owner's network), password material, `check_results`. Check targets are replaced by a placeholder that the importer asks the user to re-create.
- Plugin references carry id, version and hash; the bundle never embeds plugin code.
- Ids are local to the bundle; the importer re-keys them to fresh UUIDv7s and rewrites references.

### 4.1 Import validation (in order; stops at first failure with a line-level error)

1. Size ≤ 50 MB; JSON nesting depth ≤ 32; no duplicate keys.
2. `format` recognised; `format` major ≤ app's supported major.
3. Schema validation of every section.
4. Integrity hash matches (when present; absence is a warning).
5. Referential integrity: every frame's instance exists; every binding's instances and ports exist in the referenced module (ports are checked against the manifest of the installed version or, if not installed, flagged as "placeholder").
6. Uniqueness: frame `z` and `mobileOrder` unique per canvas; binding tuples unique.
7. Dry-run summary is produced; nothing is written until the user confirms.

Prototype-pollution keys (`__proto__`, `constructor`, `prototype`) are rejected at any depth.

---

## 5. State isolation in storage

| Data | Where | Who can read | Who can write |
|---|---|---|---|
| Module state | `module_states` keyed by `instance_id` | The host, on behalf of the module instance the state belongs to | Commands whose `instance_id` matches and whose origin is that module |
| Module storage | `module_storage` keyed by `instance_id` | As above | As above, quota-checked |
| Entities | `entities` by `workspace_id` and `kind` | Modules with `entities.read:<kind>` | Modules with `entities.write:<kind>`, through commands |
| Config | `module_instances.config` | Host and that instance's module | Config commands from the user |
| Plugin bundles | filesystem, content-addressed | Host loader only; never served to other origins | Install command |
| Secrets | `secrets`, encrypted | Proxy only, never returned to any client or module | Owner, write-only API |

The server, not the client, derives `instance_id` for module commands **and for proxy calls** from the authenticated session ([08 §6.1](08-security.md#61-single-path)). The one REST shape that carries an instance reference, `/workspaces/:id/proxy/fetch`, uses `instanceId` only as a consistency check: the server maps the authenticated RPC bridge (or the first-party session) to its own instance record and rejects a mismatch. A caller cannot gain another instance's proxy policy by supplying a different id. Verification is covered by the isolation tests in [10 §7](10-testing-performance.md#7-module-isolation-tests).

**Shared links expose no module state and no entities.** [03 S12](03-ux-interaction.md#7-screens) is aligned: a shared snapshot renders structure (frames, titles, bindings) and each module as a static summary (declared `summaryMetric` or the host default), labelled "shared summary". Cached module state and entity bodies are never included in the share snapshot; a future "include data" option would be an explicit owner choice with its own threat model, not a default.

---

## 6. Module version migrations (storage side)

Behaviour is specified in [06 §10](06-modules-plugins.md#10-versioning-and-migration). The storage-side rules:

1. Before a state migration chain runs, the host copies the current state into `module_state_backups` (one row, replaced each time).
2. The chain runs in memory (first-party) or inside the sandbox (third-party, [06 §10.2](06-modules-plugins.md#102-state-migrations)). On success, one transaction writes the migrated state, `state_version`, a new `module_states.revision`, and a `migration_log` row with `outcome = 'ok'`.
3. On failure, nothing is written, `migration_log` records `outcome = 'failed'` with an error code, and the instance is read-only until the user chooses restore or reset.
4. If the stored `state_version` is above what the installed module supports, the instance is not loaded; the row is untouched and the log records `downgrade_refused`.
5. Entity schema migrations run as a batched job (500 rows per transaction), idempotent by `schema_version`, preceded by a dry-run report.

---

## 7. API

### 7.1 Conventions

- Base path `/api/v1`. A breaking change ships as `/api/v2` and `/api/v1` lives for one major release.
- JSON in and out. Errors are `application/problem+json` (RFC 9457) with a stable `type` code (`mosaic.errors.capability_denied`, `…stale_revision`, `…validation_failed`, etc.).
- Auth: session cookie (`HttpOnly; Secure; SameSite=Lax`). Mutating requests must carry `X-Mosaic-Request: 1` and a same-origin `Origin` header; the server rejects others (CSRF, [08 §13](08-security.md#13-host-hardening)).
- Pagination: cursor-based (`?cursor=…&limit=…`, max 500).
- Times: ISO 8601 UTC.
- IDs: UUIDv7 strings.
- Rate limits: login 5 per minute per IP; commands 60 requests per minute per user; proxy per [08 §6](08-security.md#6-network-access).
- Every mutation goes through `POST …/commands`. There are no `PATCH` endpoints for layout, state or entities. This is the single-mutation-surface rule (D6), enforced by not having the others.

### 7.2 Endpoints

**Auth and setup**

| Method | Path | Purpose | Notes |
|---|---|---|---|
| GET | `/setup` | Whether first-run setup is available | 200 `{available: bool}` |
| POST | `/setup` | Create the single user | 409 once any user exists; the check and insert are one transaction with a unique constraint, so the race cannot create two users |
| POST | `/auth/login` | Create session | Constant-time response on unknown user; rate-limited |
| POST | `/auth/logout` | End session | |
| GET | `/auth/session` | Current user and CSRF state | |
| POST | `/auth/password` | Change password | Revokes all other sessions |

**Workspaces**

| Method | Path | Purpose |
|---|---|---|
| GET | `/workspaces` | List live workspaces |
| POST | `/workspaces` | Create: `{name, from: "blank" | "template:<id>" | "bundle:<uploadId>"}` |
| GET | `/workspaces/:id` | Metadata |
| PATCH | `/workspaces/:id` | Name, glaze, appearance, visibility (these are host settings, so this is the one PATCH; it is still validated like a command) |
| DELETE | `/workspaces/:id` | Move to trash |
| POST | `/workspaces/:id/restore` | Restore from trash |
| POST | `/workspaces/:id/duplicate` | `{includeState: bool}` |
| GET | `/workspaces/:id/snapshot` | Full document at `seq`, for initial load and recovery |
| GET | `/workspaces/:id/export` | `?scope=structure|data`; returns bundle |
| POST | `/workspaces/import` | Upload; `?dryRun=true` returns the summary without writing |
| POST | `/workspaces/:id/templates` | Save as a user template `{name, description}` |
| GET | `/templates` | Built-in and user templates |

**Commands and sync**

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces/:id/commands` | Submit a batch (§7.3) |
| GET | `/workspaces/:id/changes?since=<seq>&limit=` | Pull committed commands after `since` |
| WS | `/ws` | Authenticated change feed; one connection per browser; see §7.4 |

**Canvases (read-only projection; writes via commands)**

| Method | Path | Purpose |
|---|---|---|
| GET | `/workspaces/:id/canvases/:cid/revisions` | List retained revisions (P1) |
| POST | `/workspaces/:id/canvases/:cid/revisions/:rev/restore` | Restore; itself a command (P1) |

**Entities (read and search; writes via commands)**

| Method | Path | Purpose |
|---|---|---|
| GET | `/workspaces/:id/entities?kind=&q=&cursor=` | Search; used by the palette and the entity picker |
| GET | `/workspaces/:id/entities/:eid/links` | Backlinks |

**Plugins**

| Method | Path | Purpose |
|---|---|---|
| GET | `/workspaces/:id/plugins` | Installed plugins, status, version range, grants |
| POST | `/workspaces/:id/plugins` | `{source: {url} | {uploadId}}` → returns a preview: manifest, capabilities, hash. Does not install. |
| POST | `/workspaces/:id/plugins/:pid/install` | `{version, grants: {capability: bool}, secretBindings}` |
| PATCH | `/workspaces/:id/plugins/:pid` | `{status: "active" | "disabled", versionRange}` |
| POST | `/workspaces/:id/plugins/:pid/update` | Preview an update, with capability diff |
| DELETE | `/workspaces/:id/plugins/:pid` | Uninstall; instances become placeholders |

**Secrets (write-only)**

| Method | Path | Purpose |
|---|---|---|
| GET | `/workspaces/:id/secrets` | Names and created dates only |
| PUT | `/workspaces/:id/secrets/:name` | Set value; never returned |
| DELETE | `/workspaces/:id/secrets/:name` | Remove |

**Proxy**

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces/:id/proxy/fetch` | `{instanceId, url, method, headers?, secretRef?}`; for first-party modules and the sandbox RPC bridge alike. The server derives the calling instance from the session and treats `instanceId` as a consistency check only ([08 §6.1](08-security.md#61-single-path)); policy in [08 §6](08-security.md#6-network-access) |

**Sharing**

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces/:id/shares` | Create link; the token is shown once |
| DELETE | `/shares/:token-id` | Revoke |
| GET | `/s/:token/snapshot` | Public, read-only snapshot. Structure and static module summaries only; no module state, no entity bodies ([§5](#5-state-isolation-in-storage)). `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, rate-limited |

**Operations**

| Method | Path | Purpose |
|---|---|---|
| GET | `/healthz` | Liveness, no auth |
| GET | `/readyz` | DB reachable and migrations current, no auth |
| GET | `/metrics` | Prometheus text; disabled by default; requires a token when enabled |

### 7.3 Command submission

Request:

```json
{
  "deviceId": "0190…",
  "commands": [
    {
      "id": "0190f3a2-…",
      "type": "layout.frame.move",
      "payload": { "canvasId": "…", "frameId": "…", "x": 320, "y": 96, "baseRevision": 41 }
    },
    {
      "id": "0190f3a3-…",
      "type": "entity.update",
      "payload": { "ref": { "kind": "task", "id": "…" }, "patch": { "done": true }, "baseRevision": 7 }
    }
  ]
}
```

Semantics:
- **Atomic batch.** Either every command applies or none does. A batch is at most 100 commands and 512 KB.
- **Idempotent.** A command `id` seen before **in this workspace** returns its original `seq` and does not re-apply. Clients retry blindly after network failures without double application. The idempotency key is `(workspace_id, id)` ([§3.6](#36-command-log)).
- **Optimistic concurrency.** Commands that mutate a record carry `baseRevision`. A mismatch returns `409 stale_revision` with the current record; the client rebases (§6.2 of [05](05-architecture.md#62-conflicts)) or surfaces the conflict. Per-frame geometry edits and per-field config edits on different records are rebased by the server and do not conflict; anything whose inverse would no longer apply (group/ungroup, z-order renumbering, delete) conflicts.
- **Authorisation per command.** Origin `module` commands check the module's capabilities against the instance ID derived from the session (§5). Origin `user` commands check the session user.
- **Validation per command.** Zod schema from `packages/schema`; payload size and field limits apply.

Response `200`:

```json
{ "results": [ { "id": "0190f3a2-…", "seq": 18442 }, { "id": "0190f3a3-…", "seq": 18443 } ], "workspaceSeq": 18443 }
```

Response `422` (validation) or `409` (stale): the whole batch is rejected, with `failedIndex` identifying the command and a problem document describing it. No `seq` is assigned to any command in the batch.

### 7.4 Sync protocol

1. Client opens `/ws` and sends `{type:"hello", workspaceId, since}`. The server replies with `{type:"caught-up"}` or streams `commands` from `since+1`.
2. The server pushes `{type:"commands", commands:[…]}` in `seq` order, batches up to 100, and never skips a `seq`. A gap detected by the client triggers a pull from `/changes`.
3. If `since` is older than the oldest retained command, the server replies `{type:"snapshot-required"}` and the client fetches `/snapshot`.
4. Acknowledged outbox entries are dropped when their `id` appears in a server batch or a `results` response.
5. Heartbeat every 25 s; the connection is considered dead after 60 s without one. Reconnect uses exponential backoff with jitter, capped at 30 s.
6. One WebSocket per browser tab, shared via `BroadcastChannel` so that tabs of one browser do not open several connections.

### 7.5 Module RPC

Third-party modules do not call the REST API. They speak the postMessage RPC to the host ([06 §9](06-modules-plugins.md#9-sandbox-protocol-third-party-modules)), and the host translates allowed methods into the same command and proxy endpoints, with the instance identity attached by the host. The RPC method list is generated from the same capability table that the server enforces, so the two cannot drift.

---

## 8. Size and limit summary

| Object | Limit |
|---|---|
| Workspace bundle | 50 MB |
| Command batch | 100 commands, 512 KB |
| Command payload | 64 KB |
| Module state | 256 KB per instance |
| Module storage | 5 MB per instance |
| Entity data row | 256 KB (body 200 KB) |
| Canvas frames | 2,000 per canvas (soft), 1,000 target |
| Bindings | 500 per canvas |
| Instances per workspace | 500 |
| Retained commands | 90 days |
| Trash retention | 30 days |
| Retained canvas revisions | 50 (P1) |

---

## 9. Open data questions

Tracked in [12 §3](12-risks-decisions.md#3-unresolved-decisions): whether `entity_links` should be derived from entity data rather than stored (leaning: stored, for backlinks at scale — now carrying `workspace_id` so backlink queries and future RLS need no join); whether `commands.payload` should be compacted into snapshots after 90 days (leaning: yes, with a snapshot job); whether `module_state_backups` should be retained beyond one row (leaning: no).
