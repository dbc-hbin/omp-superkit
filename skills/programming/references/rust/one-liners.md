# One-Liners and Disposable Scripts

Production hygiene with throwaway ergonomics. Rust scripts get the same strict lints, the same miri rule when `unsafe` is touched, the same type discipline. The difference is dependency declaration lives inline.

## `rust-script` — the recommended path

Install once:

```bash
cargo install rust-script
```

Write a script:

```rust
#!/usr/bin/env rust-script
//! ```cargo
//! [dependencies]
//! anyhow = "1"
//! reqwest = { version = "0.12", features = ["blocking"] }
//! ```

fn main() -> anyhow::Result<()> {
    // Parse input, perform bounded I/O, check status, handle output errors.
    Ok(())
}
```

Make executable: `chmod +x fetch.rs`. Run: `./fetch.rs https://example.com`.

The `//! \`\`\`cargo` block is parsed as inline `Cargo.toml`. Everything else is normal Rust.

## With async

Add tokio and reqwest to the inline manifest and use `#[tokio::main]`. Reuse a configured client, bound fan-out with the patterns in [async-tokio.md](async-tokio.md), call `error_for_status`, and handle every task outcome.

## With CLI parsing

Add `clap = { version = "4", features = ["derive"] }` to the inline manifest. Define a Parser with typed inputs and a `--dry-run` option for mutating scripts; parse and report proposed targets before acting. Declare every imported dependency in the manifest.

## Caching

`rust-script` caches the compiled binary in `~/.cache/rust-script/`. First run is slow (full compile), subsequent runs are instant.

To clear: `rust-script --clear-cache`.

Pin a script's compile target into the script directory for portability:

```bash
rust-script --build-only --base-path . ./script.rs
```

This drops a `target/` next to the script with the prebuilt binary.

## `cargo-script` (RFC 3424, nightly-only)

The official replacement being built into cargo. Same idea, slightly different syntax:

```rust
#!/usr/bin/env -S cargo +nightly -Zscript
---
package:
  name = "fetch"
  edition = "2024"

dependencies:
  anyhow = "1"
  reqwest = { version = "0.12", features = ["blocking"] }
---

use anyhow::Context as _;

fn main() -> anyhow::Result<()> {
    let url = std::env::args().nth(1).context("url required")?;
    println!("{}", reqwest::blocking::get(&url)?.text()?.len());
    Ok(())
}
```

Stable cargo (1.97) still rejects `-Zscript` and refuses to run a `.rs` file directly. Use `rust-script` now; migrate once `cargo script` reaches the stable channel of every toolchain your scripts run on.

## Strict mode for scripts

Add a lints block in the inline `Cargo.toml`:

```rust
//! ```cargo
//! [dependencies]
//! anyhow = "1"
//!
//! [lints.rust]
//! unsafe_code = "forbid"
//!
//! [lints.clippy]
//! all = "deny"
//! pedantic = "warn"
//! unwrap_used = "deny"
//! expect_used = "deny"
//! panic = "deny"
//! ```
```

Now the script gets the same strictness as the main project. If you need a one-line `unwrap()` for prototype velocity, switch the lint to `warn` for that one script - never blanket `allow`.

Run with lints visible:

```bash
RUSTFLAGS="-D warnings" rust-script ./script.rs
```

## When NOT to use a script

- It is going to live longer than a week → make it a real crate with `cargo new --bin`.
- It needs custom build scripts (`build.rs`) → real crate.
- It needs binary distribution to other machines → real crate with `cargo dist`.
- It needs to be tested → real crate (scripts can technically run `#[test]`s under `cargo test`, but the workflow is awkward).

A reasonable migration path: start as a script, when complexity grows past ~200 lines or you reach for a second `.rs` file, run `rust-script --emit ./script.rs` to dump a regular Cargo project skeleton and continue from there.

## Inline tests in a script

Normal `#[cfg(test)] mod tests` and `#[test]` functions work inside the script; assert public behavior with concrete inputs.

Run tests: `rust-script --test ./script.rs`.

## A useful "Rust as awk" pattern

For ad-hoc data processing on stdin:

For JSONL, lock stdin/stdout, read with `BufRead::lines`, propagate read/JSON errors, inspect fields with `Value::get` and typed accessors, and write matching rows with fallible `writeln!`.

`cat logs.jsonl | ./filter-errors.rs` — filter JSON logs by `level == "error"`. Faster than `jq` for big files, type-safe.

For numerics:

Parse numeric lines with an explicit malformed-input policy and aggregate them. Preserve I/O errors instead of dropping failed reads through `.ok()`.

## The `rust-script` shebang trick on macOS

macOS does not support multi-arg shebangs without `env -S`. Use:

```rust
#!/usr/bin/env -S rust-script --
```

The `--` lets clap-style argument parsers see the user's args, not the rust-script arguments.

## Editor support

VS Code / Helix / Vim with `rust-analyzer`: open the script file as if it were `src/main.rs` of an inferred crate. Most editors auto-detect the inline manifest. If not, hand-create a `Cargo.toml` next to the script with matching deps for the duration of editing, then delete it.

## When `rust-script` is too heavy

For absolutely throwaway "one expression on stdin" use cases, a Rust REPL like `evcxr_jupyter` (Jupyter kernel) or `irust` (terminal REPL) is more appropriate:

```bash
cargo install irust
irust
```

But these are interactive playgrounds, not scriptable. For shell pipelines, stay with `rust-script`.

## The Promise

Same strict lints. Same `clippy::pedantic` enforcement. Same `unsafe`-requires-SAFETY rule. The agent does not get a free pass on a 30-line script. The whole point of strict scripts is that **production hygiene is cheap when the toolchain enforces it**.
