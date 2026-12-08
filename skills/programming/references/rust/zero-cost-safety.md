# Zero-Cost Safety — Zig Ergonomics in Rust

Patterns for explicit allocation, compile-time computation, bit layout and deterministic cleanup.

**When to load this file:** arena, allocator, bumpalo, const fn, const generics, comptime, zero-alloc, no-alloc, slice-based API, `#[repr]`, packed struct, bitfield, scopeguard, errdefer, RAII cleanup, Zig-like patterns.

## 1. Explicit Allocators — Arena Pattern

Zig passes `allocator: Allocator` to every function. Rust's stable equivalent: arena crates that make allocation scope visible and bulk-freeable.

### bumpalo — The Default Arena

Pass `&'a bumpalo::Bump` explicitly; `alloc_str`, `alloc_slice_copy` and `alloc` return references bounded by the arena. The caller owns the allocation lifetime. A normal Vec used to hold those references still allocates separately; arena allocation is not a claim that every allocation disappeared.

**When to use:** parsers, compilers, game frame allocators, request-scoped web handlers, any hot loop where individual `Box`/`Vec` alloc+free overhead matters.

### typed-arena — Homogeneous Arena

Use `typed_arena::Arena<T>` for same-type nodes that share a lifetime. Allocate each node through the arena and tie references to that lifetime rather than using `'static`.

**When to use:** tree/graph structures where all nodes have the same type and same lifetime.

### allocator_api (nightly) — Full Zig Parity

Nightly's `#![feature(allocator_api)]` enables allocator-parameterized containers and custom Allocator implementations. Keep unsafe allocator implementations behind the same proof/review contract as other unsafe code.

**When to use:** when you need allocator-generic data structures on nightly. For stable code, prefer `bumpalo` directly.

### Decision Tree

```
Need arena allocation?
├── All items same type, same lifetime → typed-arena
├── Mixed types, same lifetime → bumpalo
├── Need allocator-generic containers → allocator_api (nightly)
└── Just need fewer allocations → SmallVec / ArrayVec / tinyvec (stack-first)
```

### Cargo.toml

```toml
bumpalo = { version = "3", features = ["collections"] }
typed-arena = "2"
smallvec = { version = "1", features = ["union", "const_generics"] }
tinyvec = { version = "1", features = ["alloc"] }
```

## 2. Compile-Time Computation — const fn, const generics, proc macros

Zig's `comptime` runs arbitrary code at compile time. Rust splits this across three mechanisms.

### const fn — Compile-Time Pure Functions

Compute needed lookup tables in const initializers instead of at runtime. Use the smallest const-eligible algorithm; const evaluation supplies bounds checking, while explicit arithmetic still states overflow behavior.

`const fn` bodies may use `if`, `match`, `loop`/`while`, and mutable locals; trait methods (`From`, `TryFrom`, `Iterator`) are not callable in `const` on stable. That makes a **lossless widening `as` inside `const`** the one accepted numeric cast: iterate in the narrow type and widen to index so no value can truncate. Use `const { }` blocks (Rust 1.79+) for inline compile-time assertions.

```rust
fn process<const N: usize>(data: &[u8; N]) {
    const { assert!(N > 0, "N must be positive") }; // compile-time panic if N == 0
    // ...
}
```

### const generics — Type-Level Values

```rust
struct Buffer<const N: usize> { data: [u8; N], len: usize }
```

Construct with zero-filled storage and length zero. Push through `get_mut(self.len).ok_or(BufferFullError)?`, write only the proven slot, then advance length. Implement Default through the same constructor.

### proc macros — Code Generation (Zig comptime type creation)

When `const fn` is not enough (generating struct fields, impl blocks, or derive logic), proc macros fill the gap. Crate layout, `syn`/`quote`, identifier construction, and spanned errors → [macros.md](macros.md).

**Decision tree:**

```
Need compile-time value computation? → const fn
Need type parameterized by value?    → const generics
Need to generate new types/impls?    → proc macro (derive or attribute)
Need compile-time string processing? → proc macro
Need typenum-level arithmetic?       → typenum / generic-array (rare)
```

## 3. Zero-Allocation API Design — No Hidden Costs

### Slice-Based APIs — Caller Owns Memory

For an allocation-sensitive transformation, accept `input: &[u8]` and `output: &mut [u8]`, operate through iterators/zip, and return the actual count written (`min(input.len(), output.len())`). Return `Option<&str>` for a view into existing text. Let functions that naturally produce owned data return it.

### try_* APIs — Fallible Allocation

```rust
// Allocation can fail explicitly (like Zig's allocator returning error)
let mut v = Vec::new();
v.try_reserve(1_000_000)?; // returns Result, not panic

// For Box:
let b = Box::try_new(42)?; // nightly, or use allocator_api
```

### SmallVec / ArrayVec — Stack-First Collections

```rust
use smallvec::SmallVec;
use arrayvec::ArrayVec;

// SmallVec: stack for small counts, heap spillover for large
let mut tags: SmallVec<[u8; 8]> = SmallVec::new();
tags.push(1); // on stack if <= 8 elements

// ArrayVec: purely stack, fixed capacity, no heap ever
let mut buf: ArrayVec<u8, 64> = ArrayVec::new();
buf.try_push(42).map_err(|_| BufferFullError)?; // typed error instead of panic
```

### Move Out of `&mut` Without Cloning

```rust
// Take the value, leave Default behind: no clone, no Option dance.
let pending = std::mem::take(&mut self.pending);      // Vec/String/HashMap
let old = std::mem::replace(&mut self.state, State::Idle);
let conn = self.conn.take();                          // Option<T> field
```

A `.clone()` whose only purpose is to satisfy the borrow checker behind `&mut self` is almost always one of these three.

### Reuse and Pre-Size

- Reserve from a known size: `Vec::with_capacity(n)` / `String::with_capacity(n)`, or `reserve(n)` before a batch `extend`.
- In a loop, hoist a scratch buffer and `clear()` it each iteration instead of allocating a fresh one; `clear` keeps the capacity. Drop or `shrink_to` it when one outlier would pin a huge allocation.
- Format into an existing buffer with `write!(buf, ...)` (`use std::fmt::Write as _`) instead of building intermediate `format!` strings, and pass `&str` literals where no formatting happens.

Apply these on paths a profile or benchmark shows to be hot; elsewhere the clearer allocation wins.

### Cow — Defer Allocation Until Mutation

Return `Cow::Borrowed(input)` when unchanged and `Cow::Owned(...)` only when normalization creates new text.

### The #![no_std] Discipline

For maximum allocation control, go `#![no_std]`:

```rust
#![no_std]
extern crate alloc; // opt-in to heap when needed

use alloc::vec::Vec;      // explicit: I chose to allocate
use alloc::string::String; // explicit: I chose to allocate
```

Even in `std` code, the *mindset* applies: prefer `&[T]` over `Vec<T>` in function signatures, `&str` over `String`, `&Path` over `PathBuf`.

### Clippy Lints for Hidden Allocations

The groups in [cargo-strict.md](cargo-strict.md) already enable the allocation lints: `unnecessary_to_owned` and `vec_init_then_push` (in `all`, denied), `redundant_clone` (nursery), `large_stack_arrays` (pedantic). Do not re-list them in `[lints.clippy]`: a per-lint `"warn"` entry overrides the group and silently downgrades a deny.

## 4. Bit-Level Layout — repr, Packed Structs, Bitfields

Zig: `packed struct` with bit-level field control. Rust matches with `#[repr]` attributes and bitfield crates.

### #[repr(C)] — Guaranteed C-Compatible Layout

`#[repr(C)]` fixes C field order and padding rules. It does not by itself validate arbitrary bytes; use the appropriate zerocopy traits and checked parsing.

### #[repr(C, packed)] — No Padding

```rust
#[repr(C, packed)]
struct WireHeader {
    tag: u8,
    length: u16, // NOT aligned to 2-byte boundary
    checksum: u32,
}
// Total size: exactly 7 bytes. No padding.
// WARNING: taking &self.length is UB if unaligned. Use read_unaligned or zerocopy.
```

**Safe access pattern:**

Never create a reference to an unaligned packed field. If manual access is necessary, use `ptr::addr_of!` plus `ptr::read_unaligned` under a specific SAFETY proof. Prefer byte-array fields (`[u8; 2]`, `[u8; 4]`) with `u16::from_le_bytes` / `u32::from_le_bytes` and zerocopy derives, avoiding manual unsafe.

### bitfield — Bit-Level Flag Packing

Use `bitfield::bitfield!` to name getters/setters for exact bit positions or ranges, such as flags in bits 0–2 and a level in bits 3–5; test round trips for each field.

### modular-bitfield — Richer Bitfield API

Use `#[bitfield(bits = 16)]` with typed widths such as bool, B4 and B8; declare skipped/padding bits explicitly.

### zerocopy — Safe Zero-Copy Parsing

Derive `FromBytes`, `IntoBytes`, `KnownLayout` and `Immutable` on the intended representation, then parse with `zerocopy::Ref::<_, Packet>::from_prefix(bytes)` and use `into_ref()` on success. Handle invalid input rather than casting pointers or transmuting it.

### Cargo.toml

```toml
zerocopy = { version = "0.8", features = ["derive"] }
bitfield = "0.17"
modular-bitfield = "0.11"
bytemuck = { version = "1", features = ["derive"] }  # alternative to zerocopy
```

## 5. Scope Guards — errdefer / Deterministic Cleanup

Zig's `errdefer` runs cleanup only on error paths. Rust's `Drop` always runs, but `scopeguard` gives fine-grained control.

### scopeguard — The errdefer Equivalent

```rust
let cleanup = scopeguard::guard(resource, |resource| {
    if let Err(error) = cleanup_resource(resource) {
        tracing::warn!(%error, "cleanup failed");
    }
});
perform_work()?;
validate_result()?;
scopeguard::ScopeGuard::into_inner(cleanup);
```

Install the guard immediately after acquisition, and defuse only on success.

### defer! — Always-Run Cleanup (like Zig's defer)

Use `scopeguard::defer!` for a scope-exit action that must run on both success and failure. Prefer the resource's own Drop when it already supplies the cleanup (for example tempfile).

### Drop as RAII Cleanup

Use a private resource-owning type with Drop for RAII. A constructor establishes ownership after successful acquisition; Drop releases it and logs failures it cannot return. Do not silently discard fallible cleanup.

### Drop Order Is Part of the Contract

Locals drop in reverse declaration order; struct fields drop in declaration order (first field first). When one resource must outlive another (a transaction before its connection, a worker handle before the channel it drains), encode it: declare the dependent field first, or call `drop(x)` at the exact point the dependency ends. Never rely on an order the code does not state.

### The errdefer Pattern — Defuse on Success

The deploy/rollback case uses the same pattern: acquire a backup, install a restore guard, perform upload and health check, then defuse. If restoration fails, report the failure and retained recovery state.

### Cargo.toml

```toml
scopeguard = "1"
tempfile = "3"  # idiomatic RAII temp files/dirs
```

## Summary: Zig Advantage → Rust Pattern

| Zig Feature | Rust Equivalent | Difficulty | Reference |
|---|---|---|---|
| Explicit allocator passing | `bumpalo` / `typed-arena` / `allocator_api` | Easy | §1 |
| `comptime` value computation | `const fn` + `const { }` blocks | Easy | §2 |
| `comptime` type generation | proc macros (derive / attribute) | Medium | §2 |
| No hidden allocations | `#![no_std]` / slice-based APIs / `Cow` | Style choice | §3 |
| `packed struct` / bitfields | `#[repr(C, packed)]` / `bitfield` / `zerocopy` | Easy | §4 |
| `errdefer` | `scopeguard::guard` + defuse on success | Easy | §5 |
| `defer` | `scopeguard::defer!` / `Drop` | Easy | §5 |

## When NOT to Use These Patterns

- **Arena allocation** overkill for simple CLI tools that allocate once and exit.
- **Zero-alloc APIs** hurt readability when the function naturally produces owned data. Don't force `&mut [u8]` output buffers on a function that logically returns `String`.
- **`#[repr(packed)]`** only for wire formats and FFI. Never for regular domain types.
- **Scope guards** unnecessary when `Drop` on the value itself handles cleanup (e.g., `tempfile::NamedTempFile` already does this).
- **`const fn`** everything? No — only when a `const` context needs the function or it is trivially const-eligible. Don't contort logic just to be const.

The goal is **visible costs and explicit control**, not asceticism. Use `String` and `Vec` freely when they're the right tool. Reach for these patterns when allocation behavior matters for correctness or performance.
