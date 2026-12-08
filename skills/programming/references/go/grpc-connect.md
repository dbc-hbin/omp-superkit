# RPC — Connect-Go (default) + grpc-go (fallback) + protovalidate

`connectrpc/connect-go` is the default. It is wire-compatible with gRPC, also speaks Connect protocol + gRPC-Web from browsers, and uses ordinary `net/http` so middleware (logging, auth, tracing) composes the same way as REST. Reach for raw `grpc-go` only when you need a gRPC-specific feature Connect lacks.


## When Connect vs grpc-go

| Need | Use |
|---|---|
| Standard unary + server-streaming + client-streaming | **Connect** |
| Browser client without `grpc-web` proxy | **Connect** (native gRPC-Web support) |
| HTTP/1.1 fallback for hostile networks | **Connect** (gRPC requires HTTP/2 end-to-end) |
| Server reflection for `grpcurl` | grpc-go (Connect has reflection too, but ecosystem smaller) |
| Bidirectional streaming with frame-level control | grpc-go |
| Strict gRPC environment (Envoy with gRPC filters, Istio strict mode) | grpc-go |

**Default**: Connect. The default has been correct since 2024.


## Toolchain — Buf, not protoc

```bash
go install github.com/bufbuild/buf/cmd/buf@latest
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
go install connectrpc.com/connect/cmd/protoc-gen-connect-go@latest
go install github.com/bufbuild/protovalidate/cmd/protoc-gen-go-vtproto@latest
```

Buf replaces `protoc` for everything: linting, breaking-change detection, codegen, formatting. The `protoc` toolchain is dead-letter walking — every modern proto project uses Buf.


## Project layout

Keep `.proto` definitions and Buf configuration/lockfile under the chosen proto root. Generate Go messages into `gen/<package>/v1/` and service bindings into its `<package>v1connect/` directory.

**`gen/` is committed.** Generated code is part of the API contract; CI proves it is up-to-date.


## `buf.yaml`

```yaml
version: v2
modules:
  - path: proto
lint:
  use:
    - STANDARD
breaking:
  use:
    - FILE
```

## `buf.gen.yaml`

```yaml
version: v2
managed:
  enabled: true
  override:
    - file_option: go_package_prefix
      value: github.com/your-org/myservice/gen
plugins:
  - remote: buf.build/protocolbuffers/go
    out: gen
    opt:
      - paths=source_relative
  - remote: buf.build/connectrpc/go
    out: gen
    opt:
      - paths=source_relative
  - remote: buf.build/bufbuild/validate-go
    out: gen
    opt:
      - paths=source_relative
```

The `buf.build/...` plugin URIs use Buf's hosted remote registry — no local plugin installation needed.

## Taskfile target

```yaml
gen:proto:
  cmds:
    - buf lint
    - buf format -w
    - buf generate
  sources:
    - proto/**/*.proto
    - buf.yaml
    - buf.gen.yaml
```

Run `task gen:proto` after editing any `.proto`. CI runs `buf generate` then `git diff --exit-code` to catch stale generated code.


## A `.proto` with validation

```proto
syntax = "proto3";
package myservice.v1;
import "buf/validate/validate.proto";
message CreateUserRequest {
  string email = 1 [(buf.validate.field).string.email = true];
  string username = 2 [(buf.validate.field).string.min_len = 3];
}
```

Declare package/go-package, service methods, response types and field constraints in the proto. Use string length/pattern and numeric range rules where the contract needs them.

`protovalidate` replaces the abandoned `protoc-gen-validate` — it is the official Buf-backed successor as of 2024, supported by Connect's interceptor pipeline.


## Server — Connect

Construct the protovalidate instance and validation interceptor at startup, checking errors. Mount the generated `New<Service>Handler` on `http.ServeMux` with logging and validation interceptors. Handlers receive `ctx` and typed `*connect.Request[T]`, call the domain service, map errors, and return `connect.NewResponse(...)`. For cleartext HTTP/2 gRPC clients, wrap the mux with `h2c.NewHandler(mux, &http2.Server{})`; configure normal HTTP server lifecycle/timeouts as in [backend-stack.md](backend-stack.md).

The handler is **just an `http.Handler`** — mount it in the same `http.ServeMux` as your REST routes if you want one binary serving both.


## Error mapping — Connect codes

Centralize mapping: invalid domain input → `CodeInvalidArgument`; missing record → `CodeNotFound`; missing authentication → `CodeUnauthenticated`; conflict → `CodeAlreadyExists`. Wrap with `connect.NewError`. Log unknown errors internally and expose only a generic `CodeInternal` message.

Connect codes map 1:1 to gRPC codes. Clients see canonical error semantics.


## Logging interceptor

A `connect.UnaryInterceptorFunc` wraps `next(ctx, req)`, measures elapsed time, and logs `req.Spec().Procedure` plus the outcome with structured slog attributes. Return the original result/error.

For streaming, implement the full `connect.Interceptor` (`WrapStreamingClient`, `WrapStreamingHandler`). Pattern is identical.


## Server streaming

A streaming handler selects between `ctx.Done()` and its event/error sources, returns cleanly when the event stream closes, checks every `stream.Send` error, and maps service failures to Connect errors.

Same shape as SSE in `backend-stack.md`. Connect handles HTTP/2 framing.


## Client

Construct the generated client with a configured `http.Client` and base URL. Send typed requests with `connect.NewRequest`, preserve request deadlines, and inspect failures with `errors.As(err, &connectErr)` where `connectErr` is `*connect.Error`. Select `connect.WithGRPC()` when strict gRPC framing is required.


## When you genuinely need raw grpc-go

Use `google.golang.org/grpc`, create a server with the needed interceptors, register the generated service, and handle listener/serve errors.

The codegen is from `protoc-gen-go-grpc` (different binary from `protoc-gen-connect-go`). You can codegen **both** in the same `buf.gen.yaml` and switch by importing the right package. Most teams pick one.


## When NOT to use RPC at all

If your callers are all browsers, mobile apps, third-party developers, or the long tail of "things humans curl": **stay with REST + OpenAPI**. RPC's overhead is justified for service-to-service inside a single org. Outside that boundary, JSON over HTTP wins on debuggability.

`oapi-codegen/oapi-codegen/v2` generates Go server stubs and clients from OpenAPI 3 — the REST equivalent of what Connect does for proto. Same parse-don't-validate boundary discipline, different wire format.


## Sources

- Connect docs: https://connectrpc.com/docs/go/getting-started
- Buf: https://buf.build/docs
- protovalidate: https://github.com/bufbuild/protovalidate
- "Why we replaced protoc with buf" (Buf blog): https://buf.build/blog
- gRPC vs Connect comparison: https://connectrpc.com/docs/introduction
