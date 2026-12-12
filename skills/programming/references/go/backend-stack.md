# HTTP Backend Stack — gin + slog + validator + pgx

Default HTTP service conventions, drawn from [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI). For framework selection, see [libraries.md](libraries.md).


## `go.mod`

Use Go 1.23+ and the existing defaults: `gin-gonic/gin`, `go-playground/validator/v10`, `caarlos0/env/v11`, `google/uuid`, `jackc/pgx/v5` and `golang.org/x/sync`. Keep dependency versions in the consuming project's `go.mod`.


## Project structure

Keep `cmd/server/main.go` as wiring; put startup in `internal/cmd`, typed configuration in `internal/config`, transport/middleware/handlers in `internal/api`, invariant-bearing types in `internal/domain`, business logic in `internal/service`, sqlc/pgx in `internal/store`, and logging in `internal/obs`. See [bootstrap.md](bootstrap.md).


## `cmd/server/main.go`

Create the root context with `signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)`, defer its stop function, and call `cmd.Execute(ctx, logger)`. Use the same logger to report a returned error once and choose the process exit code in `main`.


## `internal/config/config.go`

Parse a `caarlos0/env/v11` config struct at startup. The recipe defaults are host `0.0.0.0`, port `8080`, read timeout `15s`, write timeout `30s`, shutdown timeout `20s`, log level `info`, log format `json` and environment `development`; `DATABASE_URL` is required. Return parse errors.


## `internal/obs/logger.go`

Inject a `*slog.Logger` built with an explicit level, `AddSource`, and text or JSON handler. If logs need `request_id`, wrap `slog.Handler.Handle` to add the typed context value; keep the key unexported and provide an `obs.WithRequestID` accessor.


## `internal/api/server.go`

Create `gin.New()` in release mode, install the middleware below, mount handlers, and embed it in `http.Server` with configured read/write timeouts. Run the listener with a buffered error channel; treat `http.ErrServerClosed` as normal. On root cancellation, call `Shutdown` using a fresh context bounded by `ShutdownTimeout`, and return its error.

`gin.Default()` installs text Logger and Recovery without logger injection; use `gin.New()` so the application owns both.


## Middleware ordering — the rule that actually matters

```
RequestID    →   Recovery    →   Logger    →   CORS    →   Auth    →   Handler
   (1)            (2)              (3)            (4)         (5)
```

1. **RequestID** is first so every subsequent middleware sees it.
2. **Recovery** wraps everything after it. Order: a panic in CORS still gets caught.
3. **Logger** sees the request_id and the recovered panic.
4. **CORS** before Auth — OPTIONS preflight must return without auth.
5. **Auth** is the last cross-cutting middleware. Per-route auth (admin-only) is mounted on a sub-router with extra middleware.

Keep login and health routes public. Mount authenticated routes in a group with Auth, and admin routes in a group with both Auth and RequireRole. Do not apply authentication to every route indiscriminately.


## Middleware examples

### `middleware/request_id.go`

Read or generate `X-Request-ID` (UUID v7 in this recipe), put it in the request context via the typed accessor, echo it as a response header, then call `c.Next()`.

### `middleware/recovery.go`

Use deferred recovery around `c.Next()`. Log the panic and `debug.Stack()` through the injected logger; write a generic 500 only when the writer has not already sent a response, then abort the request.

### `middleware/request_logging.go`

Around `c.Next()`, capture duration and log method, path, status, bytes, elapsed time and client IP with typed slog attributes.

The `sloglint` linter enforces typed attrs (`slog.String(...)`) over `slog.Any("path", ...)`. Keep the form.

### `middleware/cors.go`

Set the allowed origin/method/header policy and short-circuit OPTIONS with HTTP 204 before authentication. Match the origin policy to the service's authorization model.


## Handlers — the canonical shape

Handlers own wire binding and response mapping: `ShouldBindJSON` → field-specific `validator.ValidationErrors` or malformed-JSON error → domain constructors → service call with `c.Request.Context()` → `httperr.Write` on failure or typed success response. Keep domain and transport types separate.

See `data-modeling.md` for the validator tag reference; see `error-handling.md` for the `httperr.Write` funnel.


## SSE streaming — the production pattern

Derive a cancellable request context. Before writing, set `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`, and `X-Accel-Buffering: no`. Require an `http.Flusher`. Select between cancellation, upstream chunks and errors; send `data: <chunk>\n\n`, flush each event, emit `data: [DONE]\n\n` on normal completion, and use an SSE error event for a failure after streaming has begun.

Headers precede the first Write (otherwise gin chooses text/plain). Flushing prevents end-of-response buffering; the trailing `\n\n` is required for event parsing. Client cancellation must stop upstream work.


## WebSocket upgrade

Use `github.com/gorilla/websocket`. Configure the upgrader's read/write buffers (4096 in the recipe) and a production origin check. Handle upgrade errors, close the acquired connection, and stop on read/write failure.

For long-lived connections, use `conn.SetReadDeadline` + `SetPongHandler` for keepalive. CLIProxyAPI's `wsrelay` package is a reference implementation.


## Database wiring — pgx pool, injected, never global

Inject a `pgxpool.Pool`; never use a global. The canonical pool creation, initial ping, bounds, failure cleanup and final ownership are in [sqlc-pgx.md](sqlc-pgx.md#storepoolgo).


## Healthcheck

Ping the pool with the request context; report HTTP 503 for an unavailable DB and 200 when healthy.

Mount BEFORE auth. Health checks must be unauthenticated.


## Testing the server

Mount the actual handlers on a gin engine, send a typed request with `httptest.NewRequest`, run it through `ServeHTTP` and a recorder, then assert status and decoded response fields. Keep the service/store boundary appropriate to the scenario.

See `testing.md` for full patterns (testcontainers integration, table-driven, goleak).


## Sources

- gin docs: https://gin-gonic.com/docs/
- CLIProxyAPI (reference impl): https://github.com/router-for-me/CLIProxyAPI
- pgx pool: https://pkg.go.dev/github.com/jackc/pgx/v5/pgxpool
- SSE spec: https://html.spec.whatwg.org/multipage/server-sent-events.html
- Go's `http.Server` graceful shutdown: https://pkg.go.dev/net/http#Server.Shutdown
