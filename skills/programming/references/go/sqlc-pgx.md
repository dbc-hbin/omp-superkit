# Database Stack — sqlc + pgx + goose + testcontainers

The canonical 2026 PostgreSQL stack. **Type-safe SQL with zero runtime reflection**, hot-path-friendly connection pooling, sane migrations, real Postgres in tests.

If you came here from a `gorm` project: gorm is rejected. See "Why not gorm" at the end.


## Toolchain

```bash
go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest
go install github.com/pressly/goose/v3/cmd/goose@latest
```


## Layout

Keep `sqlc.yaml`, cumulative `schema.sql`, resource-specific `queries/*.sql`, generated `sqlc/`, append-only `migrations/`, the pool factory and domain-facing stores under `internal/store/`. Test stores against a real database.


## `sqlc.yaml`

```yaml
version: "2"
sql:
  - engine: "postgresql"
    schema:  "schema.sql"
    queries: "queries"
    gen:
      go:
        package: "sqlc"
        out:     "sqlc"
        sql_package: "pgx/v5"
        emit_json_tags: false
        emit_prepared_queries: false
        emit_interface: true          # generates a Querier interface
        emit_exact_table_names: false
        emit_pointers_for_null_types: true
        emit_empty_slices: true
        overrides:
          - db_type: "uuid"
            go_type:
              import: "github.com/google/uuid"
              type:   "UUID"
          - db_type: "timestamptz"
            go_type:
              import: "time"
              type:   "Time"
```

Key choices:

- `sql_package: "pgx/v5"` — generated code uses pgx directly, not `database/sql`. Faster, type-safer.
- `emit_interface: true` — generates a `Querier` interface. Lets stores accept either `*pgxpool.Pool` or `pgx.Tx` for transaction support.
- `emit_pointers_for_null_types: true` — nullable columns become `*T`, not `sql.NullString`. Cleaner mapping to domain types.
- `overrides` for `uuid` → `google/uuid.UUID` and `timestamptz` → `time.Time`.


## `schema.sql`

`schema.sql` is the cumulative end-state DDL parsed by sqlc, not the migration history. Maintain it with schema changes or regenerate from a fresh database using `pg_dump --schema-only`.


## `queries/users.sql`

```sql
-- name: GetUser :one
SELECT id, email, username, created_at FROM users WHERE id = $1;
```

Name each query and choose its result cardinality; bind input as parameters instead of interpolating SQL.

sqlc directives:

- `:one` — exactly one row; returns `(T, error)`. Returns `pgx.ErrNoRows` on miss.
- `:many` — zero or more rows; returns `([]T, error)`.
- `:exec` — no rows returned; returns `error`.
- `:execrows` — returns `(int64, error)` with affected row count.
- `:batchone` / `:batchmany` / `:batchexec` — pgx batch mode for bulk operations.

Run `task gen:sqlc` (or `sqlc generate`). The generated file is committed; CI checks it is up-to-date.


## Generated code shape (`sqlc/users.sql.go`)

sqlc emits row/parameter structs, query text, and context-aware `Queries` methods that scan the declared columns. Do not duplicate or edit generated implementations.

Type-safe inputs, type-safe outputs, compile-time-checked column-to-field mapping. **A schema change that drops a column breaks compilation.** Hand-rolled SQL would have failed at runtime.


## `store/pool.go`

Parse the DSN with `pgxpool.ParseConfig`, set pool limits (`MaxConns=25`, `MinConns=5`, max lifetime 1h, idle time 30m, health check 1m as the starting recipe), then call `pgxpool.NewWithConfig`. Ping before returning the pool; close it on ping failure and wrap parse/connect/ping errors with `%w`. The application owns final pool closure.

`pgxpool.Pool` is `Querier`-compatible (implements the interface sqlc generates). Same pool flows into sqlc queries unchanged.


## `store/user_store.go` — domain ↔ sqlc

Construct `sqlc.Queries` with `sqlc.New(pool)`. Store methods take domain inputs, map them explicitly to generated parameters, and reconstruct invariant-bearing domain fields through constructors. Translate `pgx.ErrNoRows` to the domain not-found error; wrap other failures with operation context. Invalid stored data is a DB-invariant failure.

The wrapping is verbose. **That is the point.** sqlc rows are storage representations; domain types are business representations. Mapping them explicitly is where invariants are enforced.

`pgx.ErrNoRows` becomes `domain.ErrUserNotFound` — callers never see storage-level errors.


## Transactions — pgx.Tx satisfies the Querier interface

Begin the transaction with the caller's context, arrange rollback immediately, bind queries with `q.WithTx(tx)`, run all steps through that query instance, and commit only after success. Preserve operation/commit errors; account for rollback failures except the expected already-closed transaction.

Pattern:

- `defer tx.Rollback(ctx)` immediately after `Begin` — safe even after Commit (returns "tx closed", which we ignore via the unhandled return).
- `q.WithTx(tx)` returns a `*Queries` bound to the tx.
- Last line: `tx.Commit(ctx)`.

For nested transactions across multiple stores, accept a `Querier` parameter:

```go
func (s *UserStore) CreateTx(ctx context.Context, q sqlc.Querier, u domain.User) (domain.User, error) {
    // uses q instead of s.q — caller decides if it's pool or tx
}
```


## Migrations — goose

```bash
goose -dir internal/store/migrations create create_users sql
```

Each SQL migration has `-- +goose Up` and `-- +goose Down` sections describing the forward and reverse DDL.

Run:

```bash
goose -dir internal/store/migrations postgres "$DATABASE_URL" up
goose -dir internal/store/migrations postgres "$DATABASE_URL" status
goose -dir internal/store/migrations postgres "$DATABASE_URL" down
```

Rules:

- One DDL change per migration. Never combine schema + data migrations in one file.
- `Down` is real, not a stub. CI runs `up` → `down` → `up` on a fresh container to prove reversibility.
- Migrations are append-only. Never edit a merged migration; add a new one.

`goose` can run programmatically as well:

```go
import "github.com/pressly/goose/v3"

if err := goose.UpContext(ctx, db, "migrations"); err != nil { ... }
```

Useful for tools that own their schema (CI runner, integration test setup).


## Integration tests — testcontainers

Use `testcontainers-go/modules/postgres` with a pinned image (the recipe uses `postgres:16-alpine`), explicit credentials and `postgres.BasicWaitStrategies()`. Register container termination and pool closure with `t.Cleanup`, obtain the DSN with `ConnectionString(ctx, "sslmode=disable")`, apply migrations, and exercise create/read behavior through the real store. Helpers call `t.Helper()` and fail setup with `require.NoError`.

testcontainers spins a real Postgres in Docker, runs migrations, hands you a pool. Tests are slow (~2s startup) but **real** — no fake that diverges from production.

For test suites with many cases, share one container across tests in the same package via `TestMain`:

A shared `TestMain` container can amortize startup. Run migrations once and explicitly release resources before `os.Exit`; per-test transactions must roll back.

Each test then uses a transaction it rolls back at the end — fast and isolated.


## Why NOT gorm

| Concern | gorm | sqlc + pgx |
|---|---|---|
| Type safety | runtime reflection; column-to-field via tags | compile-time-checked from SQL |
| Performance | 2–5x slower than pgx | pgx is the fastest Go pg driver |
| N+1 queries | encouraged by `Preload` API | explicit JOIN in `.sql` |
| Migrations | AutoMigrate (unsafe in prod) | goose, explicit |
| Debugging | "what query did it run?" requires logging | the query IS the source |
| Cancellation | spotty ctx support | first-class |
| Active development | Yes but with churn and breaking changes | sqlc is stable |

Existing gorm projects: leave them. New code: sqlc + pgx.


## Sources

- sqlc docs: https://docs.sqlc.dev
- pgx: https://github.com/jackc/pgx
- goose: https://github.com/pressly/goose
- testcontainers-go: https://golang.testcontainers.org
- pgx pool config: https://pkg.go.dev/github.com/jackc/pgx/v5/pgxpool#Config
