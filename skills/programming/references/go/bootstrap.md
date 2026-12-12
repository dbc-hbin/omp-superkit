# Bootstrap — Project Layout, Toolchain, Taskfile, CI

Run `bun run "$SKILL_DIR/scripts/go/new-project.ts" <name>` for the scaffold. Its linked templates own the generated files; add project-specific generators and migration targets from this guide.

## Toolchain pin

`go.work` (monorepo) or just rely on `go.mod`'s `go 1.23` directive (single module). Go 1.21+ auto-downloads matching toolchain when the local `go` binary is older. **No `.tool-versions` / `asdf` / `mise` indirection required** unless your shop standardizes on it.

```bash
# Confirm a working toolchain
go env GOTOOLCHAIN   # should be "auto" or your pinned version
go version           # ≥ 1.23
```

## Required global installs

Install the starter's tools with Go 1.23. Newer tool releases may require a newer Go version.

```bash
go install mvdan.cc/gofumpt@v0.7.0
go install golang.org/x/tools/cmd/goimports@v0.31.0
go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.0.0
go install go.uber.org/nilaway/cmd/nilaway@v0.0.0-20250312172456-549502ddea40
go install github.com/go-task/task/v3/cmd/task@v3.42.1
```

Install these only for projects that use SQL generation, migrations or mocks:

```bash
go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest
go install github.com/pressly/goose/v3/cmd/goose@latest
go install go.uber.org/mock/mockgen@latest
```

For Connect/protobuf projects, additionally:

```bash
go install github.com/bufbuild/buf/cmd/buf@latest
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
go install connectrpc.com/connect/cmd/protoc-gen-connect-go@latest
```

## Project layout — the canonical tree

Keep `go.mod`, `go.sum`, `Taskfile.yml`, `.golangci.yml`, `.editorconfig`, `.gitignore`, README and AGENTS at the root. Put binary wiring in `cmd/<binary>/main.go`; transport in `internal/api/`, invariants in `internal/domain/`, business logic in `internal/service/`, persistence in `internal/store/`, configuration in `internal/config/`, and observability in `internal/obs/`. Store SQL queries, generated sqlc code and migrations separately. RPC definitions belong in `proto/`, generated contracts in `gen/`, shared test fixtures in `test/`, and CI in `.github/workflows/ci.yml`. Add `pkg/` only for a published library.

**Rules**:

- `cmd/<binary>/main.go` is ≤ 50 LOC. Anything more lives in `internal/cmd/`.
- `internal/` is **the** business code. Other modules cannot import it (Go compiler-enforced).
- `pkg/` is for things you genuinely want third parties to import. Empty until proven otherwise.
- No `utils/`, `helpers/`, `common/`, `shared/`. **REJECT.** Files are named after the concept they own.
- One package per directory. One responsibility per package.

## `Taskfile.yml` — the entry point for every action

Use the scaffold's [Taskfile template](../../scripts/go/templates/Taskfile.yml) as the executable source. Add only generators and migrations used by the project.

| Target | Commands |
|---|---|
| `fmt` | `gofumpt -w .`; `goimports -w -local "$(go list -m)" .` |
| `lint` | `golangci-lint run --timeout 5m ./...`; `nilaway ./...` |
| `test` | `go test -race -shuffle=on -count=1 ./...` |
| `test-cover` | Same test flags with `-coverprofile=coverage.out`; `go tool cover -html=coverage.out -o coverage.html` |
| `build` / `run` | `go build -trimpath -ldflags="-s -w" -o bin/server ./cmd/server`; `./bin/server` |
| `gen:sqlc` / `gen:mocks` / `gen:proto` | `sqlc generate`; `go generate ./...`; `buf generate` |
| `migrate:up` / `migrate:down` | `goose -dir internal/store/migrations postgres "$DATABASE_URL" up` / `down` |

Track generator inputs and outputs in Taskfile `sources` / `generates`: SQL queries and sqlc config, proto files and Buf config. `task` runs format, lint and test in parallel where possible; `task ci` adds build.

## `go.mod` template

The scaffold sets the module path, `go 1.23` and a compatible `caarlos0/env/v11` release in `go.mod`. Run `go mod tidy` in the new project and commit `go.mod` and `go.sum` before CI. Use [libraries.md](libraries.md) for additional direct dependencies.

## `.editorconfig`

The scaffold's [.editorconfig](../../scripts/go/templates/.editorconfig) owns this configuration: UTF-8, LF, final newline, no trailing whitespace, tabs for Go and two spaces for YAML/JSON/Markdown.

## `.gitignore`

The scaffold's [gitignore](../../scripts/go/templates/gitignore) excludes build/test/profiling output and local environment files. Keep private keys and local secrets out of version control.

## CI — minimal GitHub Actions

`.github/workflows/ci.yml`:

Use the scaffold's [CI template](../../scripts/go/templates/ci.yml). Configure checkout and setup-go for the project's toolchain, install the tools pinned in the template, then run:

```bash
gofumpt -l . | (! grep .)
golangci-lint run --timeout 5m ./...
nilaway ./...
go test -race -shuffle=on -count=1 ./...
go build -trimpath ./...
```

The order matters: format → lint → nilaway → test → build. Fail fast on the cheap checks.

## `AGENTS.md` — agent-readable project facts

The scaffold fills the [AGENTS template](../../scripts/go/templates/AGENTS.md.tmpl) at the project root. Keep it short and declarative: actual commands, module responsibilities, generated paths, slog, context propagation, `%w`/`errors.Is`/`errors.As`, and the existing file-size policy.

## Sources

- Go modules reference: https://go.dev/ref/mod
- go-task: https://taskfile.dev
- golangci-lint v2: https://golangci-lint.run/docs/configuration/
- Standard project layout debate: https://go.dev/doc/modules/layout (NOT `golang-standards/project-layout` — that repo is community, not official)
