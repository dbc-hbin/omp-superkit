# axum + sqlx + tracing + tower — HTTP API Stack

The canonical production HTTP service in Rust 2026.

## Cargo.toml dependencies

```toml
[dependencies]
axum = { version = "0.8", features = ["macros", "tracing", "ws", "multipart"] }
tokio = { version = "1", features = ["full"] }
tower = "0.5"
tower-http = { version = "0.6", features = [
    "trace", "compression-gzip", "compression-br",
    "timeout", "cors", "request-id", "sensitive-headers",
    "limit", "set-header",
] }

# Errors / observability
anyhow = "1"
thiserror = "2"
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter", "json"] }
color-eyre = "0.6"

# Database
sqlx = { version = "0.8", features = [
    "runtime-tokio-rustls", "postgres", "uuid", "macros",
    "migrate", "json",
] }

# Serialization / validation
serde = { version = "1", features = ["derive"] }
serde_json = "1"
validator = { version = "0.18", features = ["derive"] }

# Types
uuid = { version = "1", features = ["v4", "v7", "serde"] }
jiff = { version = "0.1", features = ["serde"] }

# Config
config = { version = "0.14", features = ["toml", "yaml"] }
secrecy = { version = "0.10", features = ["serde"] }

# OpenAPI (optional but recommended)
utoipa = { version = "5", features = ["axum_extras", "uuid", "chrono"] }
utoipa-axum = "0.1"
utoipa-swagger-ui = { version = "8", features = ["axum"] }
```

## Project structure

Keep `main.rs` for entry, `lib.rs` for public re-exports/app construction, `config.rs` for Settings, `state.rs` for shared AppState, resource handlers under `routes/`, cross-cutting middleware under `middleware/`, domain models under `models/`, transport errors in `error.rs`, and sqlx migrations under `migrations/`.

## Error type

Define a `thiserror` AppError and `AppResult<T>`. Its `IntoResponse` maps NotFound→404, Unauthorized→401, Validation→422, Conflict→409, and internal/database errors→500. Return a stable JSON envelope `{ "error": { "code": ..., "message": ... } }`; log internal causes and expose a generic message. Preserve source errors through `#[from]`.

Pattern: business errors return `AppResult<T>`; the `IntoResponse` impl translates them to HTTP. `sqlx::Error` and `anyhow::Error` auto-convert via `From`. Internal-bucket errors are logged but never leak their `Debug` representation to clients.

## AppState

AppState holds a cloneable `PgPool`, `Arc<Settings>` and reusable `reqwest::Client`. Startup sets the pool's configured maximum and acquire timeout (3s in this recipe), connects with the secret DSN, and runs `sqlx::migrate!("./migrations")`. The HTTP client has an explicit timeout (15s here) and package/version User-Agent. Propagate setup failures.

## Route handler

Use typed `State`, `Path` and validated JSON extractors. Validate boundary fields before domain work, instrument handlers without recording state or sensitive bodies, and run parameterized `sqlx::query_as!` queries. Map PostgreSQL unique violation `23505` to Conflict, optional-row absence to NotFound, and other errors through AppError. Creation returns 201 with the typed response.

## Router assembly

Compose resource routers with state and an `/api/v1` prefix. In `tower::ServiceBuilder`, preserve request wrapping order: SetSensitiveHeaders (mark Authorization/Cookie sensitive without removing them) → SetRequestId → Trace → PropagateRequestId → timeout (30s recipe) → compression → CORS. Disable header logging in spans and report response latency. Production CORS must be explicit.

Order matters: outermost layer wraps the request first. Trace before timeout so timeouts get logged. Compression after trace so trace sees the original body size.

## Main + graceful shutdown

Install color-eyre and tracing, load Settings, construct AppState, bind `tokio::net::TcpListener`, and run `axum::serve(listener, app).with_graceful_shutdown(shutdown_signal())`. Propagate errors. Use `EnvFilter` with the recipe fallback `info,sqlx=warn,hyper=warn,tower_http=info` and JSON logging; see [async shutdown](async-tokio.md#graceful-shutdown).

## Middleware: bearer auth example

Auth middleware reads a valid `Authorization: Bearer ...` value, verifies the token against configured secrets, stores a typed AuthUser in request extensions, and calls `next.run(request)`. Missing/malformed credentials return Unauthorized.

Apply with `.route_layer(middleware::from_fn_with_state(state.clone(), require_auth))` on the subroutes that need it.

## Testing handlers

Build the real router with an isolated test database, send an HTTP request through `tower::ServiceExt::oneshot`, assert the status, collect the body with an explicit size bound, and assert decoded response fields.

`tower::ServiceExt::oneshot` calls the router directly without binding a socket. Tests run in parallel without port collisions.

## Config

Deserialize typed Settings from optional `config/default`, optional `config/<APP_ENV>` (default `dev`), then environment overrides with prefix `APP` and separator `__`. Keep DB URLs and signing material in `secrecy` types; return build/deserialization errors.

`Secret<T>` from the `secrecy` crate hides the value in `Debug`/`Display` to prevent accidental log leakage. Access via `.expose_secret()` only where needed.

## OpenAPI (optional)

Add `utoipa` derive macros on your DTOs and handlers, mount Swagger UI at `/swagger-ui`:

Derive `utoipa::OpenApi` over the actual handler paths and DTO schemas. Compose `utoipa_axum::OpenApiRouter`, split the router/spec, and merge `SwaggerUi` at `/swagger-ui` with the document at `/api-docs/openapi.json`.

## Production checklist

- Bind to `0.0.0.0` in containers, `127.0.0.1` for local-only services.
- Set `RUST_LOG=info,sqlx=warn` (or use `EnvFilter` defaults as shown).
- Send logs to stdout in JSON. Ingest via Vector / Fluent Bit / Loki.
- Run migrations on startup (`sqlx::migrate!` block). Fail fast on schema mismatch.
- Health endpoint **must hit the DB** (so load balancers know if the pool is dead).
- Add `tower::limit::RateLimitLayer` or token-bucket middleware for public endpoints.
- Set `tower_http::limit::RequestBodyLimitLayer` to bound request size.
- Compress with brotli + gzip via `CompressionLayer`.
- Tighten CORS, do not ship `CorsLayer::permissive()` to production.
- Strip sensitive headers from traces via `SetSensitiveHeadersLayer`.
- Set up SIGTERM-driven `with_graceful_shutdown` so deploys roll without dropping requests.
- Containerize with `cargo chef` for incremental Docker builds.

## Common mistakes

1. **Forgetting `error_for_status()?` on outbound `reqwest`** — 4xx silently succeeds.
2. **Returning `Result<T, sqlx::Error>` from handlers** — leak DB details to clients. Always go through `AppError`.
3. **`Json<T>` extractor before validation** — invalid JSON returns axum's default 422 with no body shape. Wrap in a `ValidatedJson<T>` extractor that runs `validator` and returns `AppError`.
4. **Holding DB connections across `.await` on slow external calls** — exhausts the pool. Acquire late, release early.
5. **Skipping `tracing::instrument`** on handlers — losing per-request span correlation.
6. **No `RequestBodyLimitLayer`** — DoS surface. Default axum has no limit.
