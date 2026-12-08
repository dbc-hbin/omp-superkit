# Unsafe Discipline

Keep unsafe operations behind a small wrapper and justify each operation with its specific invariant.

## The Three Required Components

Every `unsafe` block needs all three. No exceptions.

1. **Safe wrapper.** No `unsafe fn` or raw pointer types in the crate's public API. If a caller needs to construct an instance, the constructor either does the work safely or is `unsafe` with a documented contract.
2. **SAFETY comment.** A `// SAFETY:` line within 5 lines above the `unsafe { ... }` block, stating which invariant is upheld and where it comes from. Generic phrases ("this is safe because we checked") fail review.
3. **miri proof.** A test that exercises the unsafe path under `cargo +nightly miri nextest run`. If the path cannot be exercised under miri (FFI, syscalls), provide an alternate proof and gate behind a feature flag ending in `-skip-miri`.

## The Wrapper Pattern (`NonNull<T>` style)

Keep the raw pointer private in a small wrapper built around `NonNull<T>` and appropriate lifetime/ownership markers. Construction must establish non-nullness, alignment, initialization, validity for the required lifetime and the aliasing rules. Checks for null/alignment alone cannot establish the other obligations; a constructor delegating them to the caller is unsafe and documents them in `# Safety`. Safe accessors return references tied to the wrapper borrow. Decide Send/Sync separately from pointer representation and justify each unsafe impl with the actual ownership/threading contract.

Use `#[repr(transparent)]` when FFI requires the wrapper's underlying pointer layout; keep the raw pointer private.

## SAFETY Comment Grammar

Every comment maps one-to-one to an invariant. Format:

```rust
// SAFETY: <which invariant is upheld>: <how it is established here>.
```

Anti-examples (do not pass review):

```rust
// SAFETY: this is fine
// SAFETY: we know what we're doing
// SAFETY: the caller will not pass null
// SAFETY: tested
```

Good examples:

```rust
// SAFETY: `len <= self.capacity` was checked at line 87 and `self.ptr` was
// allocated by the same allocator we are reading through.

// SAFETY: `read_volatile` requires alignment and non-null; both hold because
// `self.inner` is an `InitPtr<T>` whose constructor enforced them.

// SAFETY: We hold `&mut self`, so no concurrent reader exists. The slice
// reference is dropped before the next `&self` borrow because we shrink the
// returned scope manually.
```

## Persistent Memory Arena Pattern (the Chris Allen example)

A persistent memory arena (PMA) is an `mmap`-backed bump allocator that survives process restarts. It is the classic "lots of unsafe under one safe surface" project.

Shape:

An mmap-backed arena owns the mapping and bump offset. Allocation computes Layout, aligns the offset, uses checked addition, verifies mapping bounds and claims a disjoint region (CAS/retry for concurrent writers) before pointer arithmetic or initialization. Each unsafe operation has its own SAFETY explanation. Return a private-pointer handle whose lifetime is tied to the arena, so the mapping outlives all accesses.

Callers use the safe handle, never the raw pointer. Keep one justified unsafe operation per block.

## Miri Invocation

```bash
# install once
rustup install nightly
rustup component add miri rust-src --toolchain nightly

# run on every change that touches unsafe
MIRIFLAGS="-Zmiri-strict-provenance -Zmiri-symbolic-alignment-check" \
  cargo +nightly miri nextest run --all-features
```

What miri catches that the borrow checker cannot:

- Use-after-free
- Double-free
- Reads of uninitialized memory
- Pointer-from-integer reconstruction that violates strict provenance
- Alignment lies (transmuting unaligned data)
- Stacked borrows / Tree borrows aliasing violations
- Data races (single-threaded model, but catches concurrent access through `UnsafeCell` misuse)
- Atomic ordering bugs in some patterns
- Memory leaks (reported by default at exit; `-Zmiri-ignore-leaks` turns it off)

## FFI Declarations (Rust 2024)

The 2024 edition makes the unsafety of FFI items visible at the declaration:

```rust
use core::ffi::{c_char, c_int};

// SAFETY: these signatures match <string.h>/<stdlib.h> for every target we build.
unsafe extern "C" {
    /// No preconditions: callable from safe code.
    pub safe fn abs(x: c_int) -> c_int;
    /// Caller must pass a valid NUL-terminated string.
    pub unsafe fn strlen(s: *const c_char) -> usize;
}

// Exported symbol: the attribute itself is unsafe because a name clash is UB.
#[unsafe(no_mangle)]
pub extern "C" fn mylib_version() -> u32 { 3 }
```

- A bare `extern "C" { ... }` block is a hard error in the 2024 edition; write `unsafe extern` and mark each item `safe fn` (no caller obligations) or `unsafe fn`. Marking an item `safe` is a promise you make for every caller; when in doubt, it is `unsafe`.
- `#[no_mangle]`, `#[export_name]`, and `#[link_section]` are written `#[unsafe(...)]`.
- A panic that unwinds out of an `extern "C"` function aborts the process (1.81+). Catch it with `std::panic::catch_unwind` at the boundary and return an error code; use `extern "C-unwind"` only when the foreign side is built to unwind.

## Uninitialized Memory

`MaybeUninit<T>` is the only way to hold memory that is not yet a valid `T`. `mem::uninitialized()` is always wrong, and `mem::zeroed()` is UB for any type whose all-zero bit pattern is invalid (references, `NonZero*`, `bool`-bearing enums, most `repr(Rust)` structs). An uninitialized array is `[const { MaybeUninit::<T>::uninit() }; N]`; write every element through `MaybeUninit::write`, then convert once, with a SAFETY comment stating that all `N` elements were written.

## When Miri Cannot Run

Certain paths are off-limits for miri: most syscalls beyond a curated allowlist, real network I/O, `std::process` calls, OS-specific FFI, hardware-dependent intrinsics on non-x86. Strategy:

1. **Isolate.** Put the un-mirifiable code in its own module behind `#[cfg(feature = "ffi-real")]` or similar.
2. **Mock at the boundary.** For everything below the FFI boundary, write a safe Rust fake (a `Vec<u8>`-backed "disk", a fake clock, an in-memory socket pair). Expose it as a trait the production code consumes.
3. **Test the fake under miri.** The fake implementation exercises the same logic minus the syscall. If the logic is unsafe (raw pointer manipulation in the fake "disk" buffer), miri catches the bug.
4. **Test the real path under regular `cargo test`.** With `cargo nextest run --features ffi-real`. No miri, but the surface area is now just the syscall boundary.
5. **Document.** A `# Safety` section in the rustdoc names the obligations the FFI puts on us, and a `# Testing` section explains the mock-vs-real split.

## Loom for Concurrency

When `unsafe` participates in a concurrent algorithm (lock-free queue, hazard pointers, custom Arc), miri's single-thread model is insufficient. Use `loom`:

Use loom imports under `#[cfg(loom)]` for atomics, Arc and threads, with std equivalents otherwise. Put a small invariant check inside `loom::model`, spawn a bounded number of operations, and join them. See [concurrency.md](concurrency.md#loom--model-checking-lock-free-code) for the configuration.

Run: `RUSTFLAGS="--cfg loom" cargo test --release`. Loom systematically explores the interleavings its bounded model allows for the test scope; combined with miri on the single-thread paths, that is strong machine-checked evidence, not a proof over every execution.

## The Forbidden List

Reject in code review, automatic CI fail:

- `unsafe { ... }` with no SAFETY comment within 5 lines above.
- `unsafe { unsafe_op_a(); unsafe_op_b(); }` (multiple unsafe ops in one block - split them, one SAFETY each). Clippy: `multiple_unsafe_ops_per_block`.
- `unsafe fn` exposed publicly without a documented `# Safety` section in rustdoc.
- `std::mem::transmute` for anything but lifetime extension on the same layout (and that should usually be `core::mem::transmute_copy` or `bytemuck::cast` if the relayout is well-defined).
- `std::ptr::read_unaligned` / `write_unaligned` without a comment explaining why aligned access is impossible.
- `from_raw_parts` / `from_raw_parts_mut` without proving the source pointer's provenance covers the entire slice.
- `Arc::get_mut_unchecked`, `Box::leak` to bypass ownership, `MaybeUninit::assume_init` on partially-initialized data, `mem::uninitialized`, `mem::zeroed` for a type whose all-zero pattern is not valid.
- `unsafe impl Send`, `unsafe impl Sync` on types containing raw pointers, without a comment naming exactly which interior-mutability rule is upheld.
- Any `unsafe` block whose justification depends on "in practice this never happens".

## The One-Line Summary

> Wrap once. Prove once. Test under miri. Never let `unsafe` escape.
