# Library Defaults — Full Decision Tree

The opinionated, audited-in-prod stack for 2026 Rust. Every entry has a one-line rationale and a canonical code snippet so the agent does not have to relearn each library's idioms.

## Async runtime — `tokio`

The default. Use `tokio` for new work. Multi-thread runtime with the default worker count unless you have a measured reason otherwise ([async-tokio.md](async-tokio.md)).

Use `#[tokio::main]` for the runtime boundary and return the application's Result; see [async-tokio.md](async-tokio.md).

Avoid:
- `async-std` — unmaintained, last release ages ago. crates.io download counts are misleading because of historical inertia.
- `smol` — fine for embedded-ish niches; outside that, the ecosystem is on tokio.
- Mixing runtimes in one binary. Pick one and stay.

## Errors — `anyhow` (apps) + `thiserror` (libs)

Application boundaries get `anyhow::Error` with `.context("...")` at every layer that adds meaning. Libraries expose `#[derive(thiserror::Error)]` enums with `#[non_exhaustive]`.

In applications, use `.context` / `.with_context` where an operation adds meaning (for example reading versus parsing a named file). In libraries, derive `thiserror::Error` on a typed, non-exhaustive enum and keep wrapped causes through `#[from]`, `#[source]` or a transparent variant.

`#[non_exhaustive]` on enums prevents downstream `match` from breaking when you add variants. `#[error(transparent)]` on a wrapper variant forwards Display + cause to the inner error. Keep the cause chain: a variant that wraps another error marks it `#[from]` or `#[source]` so `anyhow`'s `{error:#}` and reporters print every layer. Error messages are lowercase with no trailing period, because they get composed into `context: cause` chains.

## CLI — `clap` with derive

Derive typed root options and subcommands, use environment-backed defaults and counted verbosity, and keep parsing separate from execution. The canonical recipe is [clap-stack.md](clap-stack.md).

Avoid `structopt` (deprecated, merged into clap), `argh` (less ergonomic), `pico-args` (only when binary size matters more than DX).

## Logging — `tracing` + `tracing-subscriber`

Not `log` + `env_logger`. `tracing` supports spans (structured context that follows async tasks) and structured fields - `log` cannot.

The binary installs `tracing-subscriber` with EnvFilter and an explicit output policy. Instrument operations with `#[instrument(skip_all, fields(...))]`, whitelisting only useful non-sensitive fields.

Replace `println!` with `info!`/`warn!`/`error!`. Replace `eprintln!` with `tracing::error!`.

`#[instrument]` records every argument it does not skip with `Debug`, so a `&User` argument lands in the span whole, PII included. Default to `skip_all` and whitelist fields explicitly, as above; secrets live in `secrecy::SecretString` so a stray `?value` prints `[REDACTED]`. A **library** emits `tracing` events and spans but never installs a subscriber (`tracing_subscriber::…::init()`): only the binary chooses the output format and filter.

## Error reporting (binaries) — `color-eyre`

For binary `main()`, hook `color-eyre` to give pretty panics + nice `Result` printing:

Install `color_eyre::install()?` in the binary's main function and return its Result.

Library code stays on `anyhow`/`thiserror`. `color-eyre` is purely a display layer for the binary.

## Serialization — `serde` + `serde_json`

The default for any data crossing a process boundary (file, network, IPC, database column).

Model owned schemas with `#[serde(deny_unknown_fields)]`; model forward-compatible peer payloads with a deliberate `#[serde(flatten)]` extra map. Use optional/default/skip-serializing attributes according to the wire contract and checked deserialization for invariant-bearing types.

Choose per type: `deny_unknown_fields` for input whose schema you own (a typoed config key fails loudly), `#[serde(flatten)]` catch-all for payloads a newer peer may extend. The two do not combine: serde does not support `deny_unknown_fields` on a struct with a `flatten` field. `rename_all` matches the wire schema you are given, not a house style. Enums get an explicit representation (`#[serde(tag = "type")]`, or `tag` + `content`); `#[serde(untagged)]` tries variants in order and reports only "did not match any variant", so reserve it for shapes that are unambiguous by construction. Validated newtypes deserialize through their checked constructor with `#[serde(try_from = "...")]` ([type-state.md](type-state.md)). For a field whose wire format differs from its Rust type (a duration as seconds, a timestamp as a string), use `#[serde(with = "module")]` or the type's own serde feature instead of a hand-written parallel struct.

Alternatives:
- `serde_yaml` (YAML — note: YAML's "deserialize anything" surface is a security trap; prefer JSON/TOML where possible)
- `toml` (config files)
- `rmp-serde` (MessagePack — binary, fast)
- `ciborium` (CBOR)
- `bincode 2` (binary, smaller; no serde required in v2 but interop fine)

## HTTP client — `reqwest`

```rust
let client = reqwest::Client::builder()
    .timeout(std::time::Duration::from_secs(30))
    .user_agent(concat!(env!("CARGO_PKG_NAME"), "/", env!("CARGO_PKG_VERSION")))
    .https_only(true)
    .pool_max_idle_per_host(8)
    .build()?;
let value = client.get(url).send().await?.error_for_status()?.json::<Response>().await?;
```

`error_for_status()?` turns 4xx/5xx into `Err`. Always include a User-Agent. `https_only(true)` is a soundness toggle - prevents accidental http:// downgrade.

## Web framework — `axum`

Use typed state/extractors, `Router`, tower-http middleware and `axum::serve`. The complete lifecycle and boundary contract is in [axum-stack.md](axum-stack.md).

Avoid `actix-web` (legacy patterns, separate runtime model), `warp` (filter explosion in non-trivial apps), `rocket` (slow release cadence). Pair `axum` with `tower-http` for middleware (trace, compression, CORS, timeout, request-id).

## Database — `sqlx` (compile-time checked SQL)

Use `sqlx::query_as!` for parameterized typed rows and `fetch_optional` when absence is a normal result. Keep SQL, parameter and column types aligned; map storage failures at the transport boundary.

`query_as!` checks the SQL against the live database at compile time. To work without a live DB during builds, generate offline metadata: `cargo sqlx prepare`. Commit the resulting `.sqlx/` directory.

Avoid `diesel` (sync-first, heavy DSL), raw `tokio-postgres` (loses type checks), `sea-orm` (more magic, less control).

For migrations: `sqlx migrate add <name>` + `sqlx::migrate!("./migrations").run(&pool).await?`.

## Time — `jiff`

The 2025+ choice. Single crate, sane defaults, civil time / instant / span distinction.

```rust
use jiff::{Timestamp, Span, ToSpan, Zoned};

let now: Timestamp = Timestamp::now();
let in_one_hour = now.checked_add(1.hour())?;
let local: Zoned = now.in_tz("Asia/Seoul")?;
let span: Span = local - some_earlier.in_tz("Asia/Seoul")?;
```

Avoid `chrono` (old API, generic-heavy, time zone story still painful), `time` crate (split ecosystem, weaker docs). `jiff` is the post-`chrono` consolidation.

## UUID — `uuid` with v7

```rust
use uuid::Uuid;

// v7 for IDs (sortable, time-ordered, monotonic-ish, RFC 9562)
let id = Uuid::now_v7();
```

v4 is fine for nonces, v7 for primary keys (better index locality). Never v1 (leaks MAC). Cargo features: `uuid = { version = "1", features = ["v4", "v7", "serde"] }`.

## DataFrames / analytics — `polars`

For columnar data, joins, group-by, lazy plans:

Use `polars::prelude` lazy readers, compose joins/grouping/aggregation/sorting, and call `.collect()` only at the materialization boundary.

The Rust API mirrors the Python one. Use the lazy API by default; materialize with `.collect()` at the end.

## Channels

- Single-producer single-consumer or bounded MPSC → `tokio::sync::mpsc` (async) or `flume` (sync + async).
- Broadcast → `tokio::sync::broadcast`.
- Watch (latest-value pubsub) → `tokio::sync::watch`.
- Oneshot → `tokio::sync::oneshot`.

Avoid raw `std::sync::mpsc` (sync only, fewer features), `crossbeam-channel` (good but heavier; use only if you need rendezvous semantics).

## Coordinate spaces / 2D math — `euclid`

Use `euclid::Point2D<f32, ScreenSpace>` and `Point2D<f32, WorldSpace>` as distinct coordinate types; encode other semantic spaces the same way.

Generalize the pattern to your own domains (see `references/rust/type-state.md`).

## Property tests — `proptest`

Use `proptest!` with a domain strategy and a public-behavior property; see [proptest-insta.md](proptest-insta.md).

Avoid `quickcheck` (older, less ergonomic). proptest gives shrinking + regression corpus + integration with `criterion`.

## Snapshot tests — `insta`

Use `insta::assert_snapshot!` for rendered text and `assert_json_snapshot!` for structured serializable output.

`cargo insta review` (after `cargo install cargo-insta`) — interactive review of changed snapshots.

## Benchmarks — `criterion`

Stable Rust friendly (no nightly `#[bench]`).

Register Criterion benchmarks with `criterion_group!` / `criterion_main!`. Put representative setup outside the measured loop and pass timed inputs through `std::hint::black_box`.

Run with `cargo bench`. HTML reports under `target/criterion/`. Pair with `cargo bench -- --save-baseline main` then `--baseline main` for comparison.

**Profile first, then optimize.** A change made for speed ships with its measurement: the benchmark or profile (`cargo flamegraph`, `samply`) that located the hot spot, and the before/after numbers on a representative input. Source shape alone proves nothing: iterator chains, `#[inline]`, bounds checks, and `Iterator::chain` usually compile to the same code as the "optimized" rewrite. Attributes like `#[inline(always)]` and `#[cold]` go in only when a measurement shows they help, and the `std::hint::black_box` above keeps the compiler from deleting the work being timed.

## Concurrency model — `loom`

For lock-free or atomic-heavy code (channels, refcounts, hazard pointers). See `references/rust/concurrency.md` for the full pattern.

## Arena allocator — `bumpalo`

Pass the caller-owned `bumpalo::Bump` into allocation-heavy code; use `alloc`, `alloc_str` or `alloc_slice_copy` as needed and keep returned references within its lifetime.

For parser nodes, AST construction, per-request scratch: one bump pointer per allocation and one free for the whole arena. Measure the gain on your workload before claiming one.

## Web client (browser, WASM-bound) — `gloo` ecosystem

If targeting WASM browser, use `gloo-net` for fetch and `gloo-storage` for localStorage; not `web-sys` directly unless you need DOM-level APIs.

## Lazy statics — `std::sync::LazyLock` (since 1.80)

`LazyLock` for values that cannot fail at runtime (a compiled literal regex, a static table); fallible setup such as loading config belongs in `main`, where `?` reports it. Pattern → [concurrency.md](concurrency.md#once-init-primitives). Avoid `lazy_static!` (macro-heavy, predates std), `once_cell` (now in std as `LazyLock`/`OnceLock`).

## Hash maps — `std::collections::HashMap`, a faster hasher only where measured

```rust
use std::collections::HashMap;

// Keys come from trusted code and a profile shows hashing is hot:
type FastMap<K, V> = HashMap<K, V, foldhash::fast::RandomState>;
let mut counters: FastMap<String, u64> = FastMap::default();
```

std's default hasher (SipHash-1-3 with a random key) resists hash-flooding from attacker-chosen keys; keep it for any map fed by input. For trusted keys on a measured hot path, `foldhash` (the hasher `hashbrown` defaults to) or `rustc-hash` (`FxHashMap`, integer keys) are faster; `rustc-hash` is predictable, so never feed it untrusted keys. Update-or-insert goes through `map.entry(key).or_insert(..)` / `.and_modify(..)`, one lookup instead of `get` + `insert`.

For sorted iteration, use `BTreeMap`; for insertion order that is part of the contract, `indexmap::IndexMap`. For small keys with known small N, `Vec<(K, V)>` may beat both.

## File I/O — `tokio::fs` (async) or `std::fs` (sync utility)

```rust
let contents = tokio::fs::read_to_string("data.json").await?;
```

For large files: `tokio::fs::File` + `tokio::io::BufReader`. For random access, `memmap2` (with the unsafe-discipline wrappers). Many small reads or writes (line by line, record by record) go through `BufReader` / `BufWriter`, sync or async. Call `flush()` on a `BufWriter` before dropping it: `Drop` flushes too but has to discard the error.

## Decision tree

```
Need to ship the thing?
├── HTTP server         → axum + sqlx + tracing + jiff + tokio
├── HTTP client         → reqwest (+ tokio)
├── CLI                 → clap + color-eyre + tracing + indicatif (progress) + dialoguer (prompts)
├── TUI                 → ratatui + crossterm
├── Background worker   → tokio + ETL → polars + duckdb
├── Game / graphics     → wgpu + winit + euclid (or bevy if you want the engine)
├── WASM front-end      → leptos (or dioxus / yew) + wasm-bindgen + gloo
├── Embedded            → embassy (async on bare metal)
├── FFI to C / Python   → cxx (C++) / pyo3 (Python) / cbindgen (header gen)
└── Just a script       → rust-script (see one-liners.md)
```

When in doubt, search crates.io for the latest version, then check:
1. Is it maintained? (`cargo deny check` will scream if it's yanked or unmaintained)
2. Does it have `serde` feature? (boundary types should always serde)
3. Does it have `tokio` integration? (avoid runtime mixing)
4. Is it on `tokio::io::AsyncRead`/`AsyncWrite` (the std for async I/O)?
5. Are there safety-critical `unsafe` regions? If yes, has the author shipped miri proofs?
