# CLI Stack — clap + color-eyre + tracing + indicatif + dialoguer

Use this stack for new CLIs; enable interactive prompts only when needed.

## Cargo.toml

```toml
[package]
name = "mytool"
version = "0.1.0"
edition = "2024"

[dependencies]
clap = { version = "4", features = ["derive", "env", "wrap_help", "color", "unicode"] }
clap_complete = "4"
color-eyre = "0.6"
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter", "fmt"] }
anyhow = "1"
indicatif = { version = "0.17", features = ["tokio"] }
dialoguer = { version = "0.11", features = ["fuzzy-select"] }
console = "0.15"
tokio = { version = "1", features = ["macros", "rt-multi-thread", "fs", "process", "signal"] }

[profile.release]
opt-level = 3
lto = "fat"
codegen-units = 1
strip = "symbols"
panic = "abort"
```

## Command structure

Derive `Parser` for root CLI options, `Subcommand` for the closed command set, `Args` for command-specific inputs and `ValueEnum` for typed choices. Use `PathBuf` for paths, counted `-v`, a quiet/verbose conflict, global config/color/output flags, and typed subcommand options. Keep Pretty/Json/Plain output and Auto/Always/Never color choices explicit; a completions subcommand accepts `clap_complete::Shell`.

Key clap derive patterns:

- `env = "VAR"` — falls back to env var if flag not given.
- `global = true` — flag inherits to subcommands.
- `arg_required_else_help = true` — running with no args prints help instead of erroring.
- `value_enum` on an enum — case-insensitive parsing + auto-completion.
- `action = clap::ArgAction::Count` — `-v` is 1, `-vv` is 2, etc.
- `conflicts_with` — incompatible flags.

## Main + tracing init

Install color-eyre, parse once with `Cli::parse`, configure tracing/color, then dispatch into `src/commands/<name>.rs`. Verbosity maps 0→WARN, 1→INFO, 2→DEBUG, higher→TRACE; quiet is ERROR. Honor the developer EnvFilter override and default to compact, timestamp-free stderr logs. Generate completions from `<Cli as clap::CommandFactory>::command()` via `clap_complete::generate`.

Tracing on a CLI:
- **Write to stderr.** stdout is for the tool's actual output (which the user might pipe). Logs and progress bars go to stderr.
- **Verbosity from `-v`, not from `RUST_LOG`.** Users expect `-v` on a CLI; `RUST_LOG` is a developer escape hatch (kept, but secondary).

## Progress bars — `indicatif`

Use `ProgressBar` for bounded work, increment only after a unit completes, and finish explicitly. `ProgressStyle::with_template` is fallible; preserve its error. Send progress to stderr.

For unbounded operations:

```rust
let spinner = ProgressBar::new_spinner();
spinner.enable_steady_tick(Duration::from_millis(80));
spinner.set_message("connecting…");
let result = connect().await?;
spinner.finish_and_clear();
```

With multiple parallel tasks:

Give each parallel task a bar managed by one `MultiProgress`, with a stable prefix and its own completed-unit count.

When stdout is not a terminal, indicatif silently disables animation. Force on/off with `pb.set_draw_target(ProgressDrawTarget::stdout())` / `hidden()`.

## Interactive prompts — `dialoguer`

Use dialoguer's `Input` with validation, `Password` with optional confirmation, `Confirm` with a false default for irreversible choices, and `Select`/`FuzzySelect`/`MultiSelect` for typed choices. Propagate interaction errors and honor cancellation.

Detect non-TTY before prompting:

```rust
if !console::user_attended() {
    return Err(anyhow::anyhow!("input required but stdin is not a terminal"));
}
```

For automated tests, expose a `--non-interactive` flag and gate all prompts behind it.

## Structured output

Lock stdout and use fallible `Write` operations: JSON via `serde_json::to_writer` plus newline, Plain via tab-separated rows, Pretty via console styling. `println!` panics on broken pipes; handle output errors so `mytool | head -1` can terminate cleanly.

Always offer `--format json` for piping into `jq`, scripts, and other tools.

## Shell completions

Distribute the `Completions` subcommand's output in the install script:

```bash
mytool completions bash > /etc/bash_completion.d/mytool
mytool completions fish > ~/.config/fish/completions/mytool.fish
mytool completions zsh  > "${fpath[1]}/_mytool"
```

## Signal handling

In async commands select between Ctrl-C and work. On interruption, perform cleanup and return an outcome that main maps to exit 130; keep work cancellation-safe.

For synchronous commands install a one-shot `ctrlc` handler that sets an `Arc<AtomicBool>` (SeqCst store in the recipe). Check it between bounded units of work before starting another unit.

## Error reporting with color-eyre

Install `color_eyre::config::HookBuilder` in main. Suppress environment/location sections when the product wants concise errors, provide the project's actual issue link for panics, and return `real_main()` errors.

Errors with `.wrap_err("...")` from `eyre::WrapErr` (compatible with anyhow's `.context`) show as a numbered chain. `RUST_BACKTRACE=1` shows the full trace; `RUST_SPANTRACE=1` shows tracing spans where the error fired.

## Distribution

- Add `cargo dist init` for prebuilt binary release pipeline (cross-platform tarballs + installers).
- Publish to Homebrew tap, AUR, scoop, Chocolatey via dist.
- Sign Linux binaries with `cosign` if your audience is enterprise.
- Build single static binary on Linux with `--target x86_64-unknown-linux-musl` (or `aarch64-unknown-linux-musl`).
- For wasm-runnable CLIs (`wasi-cli`), add `--target wasm32-wasip1`.

## Common mistakes

1. **Mixing stdout and stderr.** Tool output goes to stdout; logs and progress go to stderr.
2. **No `--non-interactive` flag.** Interactive prompts block automation.
3. **Printing colored output unconditionally.** Honor `NO_COLOR` env var, detect TTY with `console::user_attended()`.
4. **`println!` for errors.** Use `tracing::error!` so logs go to stderr automatically and respect verbosity.
5. **`unwrap()` on `Cli::parse()`.** clap returns clean errors with `--help` text; `parse()` exits on its own.
6. **Long subcommand handlers in `main.rs`.** Split into `src/commands/<name>.rs` per command.
7. **Missing exit code semantics.** Use `std::process::exit(1)` (general error), `2` (usage), `130` (SIGINT) appropriately. Or return `Result` and let main map.

## Testing CLIs

Use `assert_cmd::Command` with `predicates` against the built binary. Assert successful `--help` on stdout and rejected unknown subcommands on stderr, including the exit result.
