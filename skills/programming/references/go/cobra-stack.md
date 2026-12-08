# CLI Stack — cobra + slog + caarlos0/env + signal handling

Use cobra for new Go CLIs.


## Toolchain

```bash
go install github.com/spf13/cobra-cli@latest
cobra-cli init mytool
cobra-cli add server
cobra-cli add migrate
```

`cobra-cli` scaffolds the `cmd/` package. Edit the result; do not regenerate.


## Layout

Keep `main.go` as the entrypoint, one command per file under `cmd/` (`root`, `server`, `migrate`, `version`), and implementation/configuration under `internal/`. Root owns persistent flags and logging; Taskfile owns build/check commands.


## `main.go`

Create a signal context for SIGINT/SIGTERM, defer its stop function, call `cmd.Execute(ctx)`, and handle the final error/exit code in `main`.

`signal.NotifyContext` (Go 1.16+) gives every subcommand a ctx that cancels on Ctrl-C. Subcommands plumb the ctx into their workers.


## `cmd/root.go`

Root defines `Use`, `Short` and `Long`, sets `SilenceUsage` and `SilenceErrors`, and performs logger setup in an error-returning pre-run hook. Persistent flags include `--verbose/-v`, `--log-format` (text/json), and optional `--config/-c`. Reject unknown log formats, write logs to stderr, and call `rootCmd.ExecuteContext(ctx)`.

Notes:

- `RunE` / `PersistentPreRunE` (the `E` variants) return errors. Use these; never use `Run` (no error return, encourages `log.Fatal`).
- `SilenceUsage: true` + `SilenceErrors: true` together: cobra stops printing the full `--help` on every command failure (the default behavior is rude in production scripts).
- `ExecuteContext` (cobra 1.8+) plumbs the ctx into every subcommand's `cmd.Context()`.


## `cmd/server.go`

Register each command with `rootCmd.AddCommand`, bind local typed flags, and have `RunE` pass `cmd.Context()` and parsed options to the corresponding `internal/` implementation.

The subcommand is a thin shim — flags + log line + delegate to `internal/server`. Anything bigger violates the 250-LOC ceiling and belongs in `internal/`.


## Subcommands with arguments

Declare positional cardinality in `Args`. Parse domain-specific positional values once, return contextual errors on invalid input, and pass the result to the implementation.

Use cobra's argument validators (`cobra.ExactArgs`, `cobra.MaximumNArgs`, `cobra.OnlyValidArgs`). They produce clean help text.


## Flag types — typed, not strings

```go
// GOOD
serverCmd.Flags().DurationVar(&timeout, "timeout", 30*time.Second, "request timeout")
serverCmd.Flags().IntVar(&port, "port", 8080, "port")
serverCmd.Flags().StringSliceVar(&hosts, "host", nil, "allowed hosts (repeatable)")

// BAD — manual parsing
serverCmd.Flags().StringVar(&timeoutStr, "timeout", "30s", "")
// ...then later: time.ParseDuration(timeoutStr)
```

`pflag` (cobra's flag lib) has typed variants for every common type. Use them; the parsing and error messages are free.


## Bind flags to env vars

cobra + viper is overkill for env binding. Use `caarlos0/env/v11`:

Call `env.Parse(&opts)` first. Override each field only when `cmd.Flags().Changed(name)` is true, retrieving it with the matching typed getter. Return parsing/getter errors.

Precedence: **flag (if set) > env > default**. Document the env var in the flag usage string.


## Version subcommand — build-injected

Keep build-injected `version`, `commit` and `date` variables. When they are empty, call `debug.ReadBuildInfo()` and use `info.Main.Version`, `vcs.revision`, `vcs.time` and `vcs`; use explicit development/unknown labels when unavailable.

Build with version injection:

```bash
go build \
  -ldflags="-X 'github.com/your-org/mytool/cmd.version=v1.2.3' -X 'github.com/your-org/mytool/cmd.commit=$(git rev-parse --short HEAD)' -X 'github.com/your-org/mytool/cmd.date=$(date -u +%Y-%m-%dT%H:%M:%SZ)'" \
  -o bin/mytool ./
```

The `debug.BuildInfo` fallback means a `go install`'d binary also has version info — no manual `-ldflags` needed.


## Shell completions

Accept exactly one of `bash`, `zsh`, `fish`, or `powershell`, and return the appropriate generator error: `GenBashCompletionV2`, `GenZshCompletion`, `GenFishCompletion`, or `GenPowerShellCompletion`.

User:

```bash
mytool completion zsh > "${fpath[1]}/_mytool"
```


## Interactive prompts — `huh` from charm

For prompts/forms (`Are you sure?`, "Pick an environment", multi-field forms):

```go
import "github.com/charmbracelet/huh"

var confirm bool
err := huh.NewConfirm().
    Title("Apply migrations to PRODUCTION?").
    Affirmative("Yes, do it").
    Negative("Abort").
    Value(&confirm).
    Run()
```

`huh` replaces `survey` (which is no longer maintained). It composes with `lipgloss` for styling.


## Progress / spinners

```go
import "github.com/charmbracelet/huh/spinner"

err := spinner.New().Title("Fetching...").Action(func() {
    // long-running work
}).Run()
```

For determinate progress (downloads, batch processing), use `vbauerster/mpb/v8`:

Use `mpb.New`, `AddBar`, `Increment` after completed work, and `Wait` before exit.


## Output — JSON vs text

Honor `--output json` for any CLI that scripts will parse:

Bind a typed `--output` selector. JSON output uses `json.NewEncoder(os.Stdout)` and propagates encoding failures; text calls the text renderer. Reject unknown formats and keep logs on stderr.

The `text` format uses `lipgloss` tables or `aquasecurity/table` for nicely-aligned columns. The `json` format is for `jq`-style piping.


## Error semantics

- Return errors from `RunE`. Cobra catches them and the `Execute` wrapper logs + exits non-zero.
- `os.Exit(1)` should appear **only in `main.go`**. Anywhere else means a subcommand cannot be tested.
- For graceful early termination ("user cancelled"), return a sentinel and check it in `Execute`:
  ```go
  var ErrCancelled = errors.New("cancelled by user")
  // ... return ErrCancelled
  // in main:
  if errors.Is(err, cmd.ErrCancelled) { os.Exit(130) }  // 128 + SIGINT
  ```


## Testing CLI commands

Set output/error writers with `SetOut` and `SetErr`, set command arguments with `SetArgs`, execute through `ExecuteContext`, and assert outcome plus output. Use a bounded context for commands that can block.

`SetArgs` + `ExecuteContext` is the canonical pattern. Bind a ctx with a short deadline for tests that would otherwise block.


## Sources

- cobra docs: https://github.com/spf13/cobra/blob/main/site/content/user_guide.md
- pflag: https://github.com/spf13/pflag
- huh: https://github.com/charmbracelet/huh
- caarlos0/env: https://github.com/caarlos0/env
- signal.NotifyContext: https://pkg.go.dev/os/signal#NotifyContext
