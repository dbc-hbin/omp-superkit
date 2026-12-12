#!/usr/bin/env bun
/**
 * Scaffold a new Rust project with strict lints, deny.toml, rustfmt.toml, and
 * rust-toolchain.toml pre-configured. The generated project passes its own
 * fmt + clippy gate before any code is written.
 *
 * ─── How to run ───
 * 1. Install Bun:  curl -fsSL https://bun.sh/install | bash
 * 2. Install Rust: https://rustup.rs (cargo >= 1.85, edition 2024)
 * 3. Run:
 *      bun run new-project.ts myproject
 *      bun run new-project.ts myproject --path ./workspace
 * ──────────────────
 *
 * Exit codes: 0 created, 1 cargo or scaffold failure, 2 usage error.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertNever, runTool } from "../shared/run-tool.ts";
import { runProject, scaffoldArgs, ScaffoldError } from "../shared/scaffold-cli.ts";

const USAGE = `Usage: bun run new-project.ts <name> [--path <dir>]

Arguments:
  name          Name of the new Rust project

Options:
  -p, --path    Parent directory where the project folder is created (default: cwd)
  -h, --help    Show this help`;

const RUST_TOOLCHAIN_TOML = `[toolchain]
channel = "stable"
components = ["rustfmt", "clippy", "rust-src"]
profile = "default"
`;

const CARGO_TOML_LINTS = `
[lints.rust]
unsafe_op_in_unsafe_fn = "deny"
missing_docs = "warn"
missing_debug_implementations = "warn"
unreachable_pub = "warn"
unused_must_use = "deny"
elided_lifetimes_in_paths = "warn"
non_ascii_idents = "deny"
trivial_numeric_casts = "warn"
unused_lifetimes = "warn"
single_use_lifetimes = "warn"
unexpected_cfgs = { level = "deny", check-cfg = ["cfg(loom)"] }

[lints.clippy]
all = { level = "deny", priority = -1 }
pedantic = { level = "warn", priority = -1 }
nursery = { level = "warn", priority = -1 }
cargo = { level = "warn", priority = -1 }
undocumented_unsafe_blocks = "deny"
multiple_unsafe_ops_per_block = "deny"
unwrap_used = "deny"
expect_used = "deny"
panic = "deny"
todo = "deny"
unimplemented = "deny"
dbg_macro = "deny"
print_stdout = "warn"
print_stderr = "warn"
allow_attributes = "deny"
allow_attributes_without_reason = "deny"
let_underscore_must_use = "deny"
indexing_slicing = "deny"
mem_forget = "deny"
clone_on_ref_ptr = "warn"
module_name_repetitions = { level = "allow" }
must_use_candidate = { level = "allow" }
`;

const DENY_TOML = `[advisories]
yanked = "deny"

[licenses]
private = { ignore = true }  # publish = false crates carry no license field
allow = ["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "Unicode-3.0", "Zlib"]

[bans]
multiple-versions = "warn"
wildcards = "deny"

[sources]
unknown-registry = "deny"
unknown-git = "deny"
`;

const MAIN_RS = `//! Command-line entry point.

use std::io::Write as _;

fn main() -> std::io::Result<()> {
    writeln!(std::io::stdout().lock(), "Hello, world!")
}
`;

const RUSTFMT_TOML = `edition = "2024"
max_width = 100
use_field_init_shorthand = true
use_try_shorthand = true
`;

const EDITION_LINE = 'edition = "2024"\n';

type ProjectOptions = { readonly name: string; readonly path: string };

function createCargoProject(projectDir: string, name: string): void {
  const result = runTool("cargo", ["new", "--bin", "--edition", "2024", "--name", name, projectDir]);
  switch (result.kind) {
    case "ok":
      return;
    case "unavailable":
      throw new ScaffoldError(`cargo not found (${result.reason}). Install Rust via https://rustup.rs`);
    case "failed":
      throw new ScaffoldError(`cargo new failed:\n${result.stderr}`);
    default:
      return assertNever(result);
  }
}

function scaffold({ name, path }: ProjectOptions): void {
  const projectDir = join(path, name);
  console.error(`Creating project ${name} at ${projectDir}`);
  createCargoProject(projectDir, name);

  writeFileSync(join(projectDir, "rust-toolchain.toml"), RUST_TOOLCHAIN_TOML);
  console.error("  wrote rust-toolchain.toml");

  const cargoToml = join(projectDir, "Cargo.toml");
  const manifest = readFileSync(cargoToml, "utf8");
  if (!manifest.includes(EDITION_LINE)) {
    throw new ScaffoldError("cargo did not create an edition 2024 package; install Rust >= 1.85");
  }
  const withMsrv = manifest.replace(EDITION_LINE, `${EDITION_LINE}rust-version = "1.85"\npublish = false\n`);
  writeFileSync(cargoToml, withMsrv + CARGO_TOML_LINTS);
  writeFileSync(join(projectDir, "src", "main.rs"), MAIN_RS);
  console.error("  appended [lints] to Cargo.toml");

  writeFileSync(join(projectDir, "deny.toml"), DENY_TOML);
  console.error("  wrote deny.toml");

  writeFileSync(join(projectDir, "rustfmt.toml"), RUSTFMT_TOML);
  console.error("  wrote rustfmt.toml");

  console.error(`\nDone! cd ${projectDir} && cargo check`);
}

const { name, values } = scaffoldArgs(USAGE, "project", {
  path: { type: "string", short: "p", default: process.cwd() },
});
runProject(() => scaffold({ name, ...values }));
