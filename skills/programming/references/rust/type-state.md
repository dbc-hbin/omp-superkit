# Type-State and Newtype Patterns

The single highest-leverage thing Rust gives a coding agent: encode invariants in the type system so the compiler refuses incorrect code. The agent does not have to "remember" rules - the rules are physical.

## The Two Core Patterns

1. **Newtype wrappers for distinct semantic units.** Money, IDs, byte offsets, coordinate spaces - each gets its own tuple struct. The agent cannot pass meters where feet are expected, even though both are `f64` under the hood.
2. **Type-state for state machines.** Instead of a struct with a `status: enum { Draft, Validated, Persisted }` field and methods that check `if self.status == ...`, model each state as its own type. Transitions are method calls that consume `self` and return a new type. Illegal transitions become unrepresentable.

## Newtype Wrapper Cookbook

### Domain IDs

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, serde::Serialize, serde::Deserialize)]
#[serde(transparent)]
pub struct UserId(Uuid);
// ProductId is a different wrapper, not an alias.
```

Expose the operations needed by callers, such as `Uuid::now_v7` construction and a borrowed UUID view.

`#[serde(transparent)]` keeps JSON/SQL round-trips identical to a bare `Uuid` - the wrapper is purely a compile-time discipline.

### Quantities with Phantom Type Tags

```rust
pub struct Quantity<Unit> {
    raw: f64,
    _unit: PhantomData<Unit>,
}
```

Use zero-sized tag types such as Meters, Feet and Seconds. Implement Add/Sub only for matching units and scalar multiplication deliberately. Unit conversion is a named method such as `to_feet`, never blanket From/Into.

Now:

```rust
let distance: Quantity<Meters> = Quantity::new(100.0);
let height: Quantity<Feet> = Quantity::new(50.0);
let combined = distance + height;   // compile error: Quantity<Meters> + Quantity<Feet>
let combined = distance + distance; // compiles
```

The agent cannot accidentally mix units. Refactors that change a quantity's underlying unit are caught at compile time everywhere the type flows.

### Byte Offsets vs Character Offsets

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct ByteOffset(pub u32);

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct CharOffset(pub u32);

impl ByteOffset {
    pub fn checked_add(self, delta: u32) -> Option<Self> { self.0.checked_add(delta).map(Self) }
}

// Converting between them is a function on the actual text.
pub fn byte_to_char(text: &str, byte: ByteOffset) -> Option<CharOffset> {
    let prefix = text.get(..usize::try_from(byte.0).ok()?)?;
    u32::try_from(prefix.chars().count()).ok().map(CharOffset)
}
```

A function signature `fn slice(text: &str, start: ByteOffset, end: ByteOffset)` cannot be called with character offsets. The UTF-8 boundary bug is now a compile error.

### Currency

Represent amounts with `rust_decimal::Decimal` in `Money<Currency>` plus `PhantomData`. Allow arithmetic only within the same currency. Cross-currency conversion requires an explicit `Rate<From, To>` so neither the unit nor rate direction can be swapped accidentally.

### Paths Rooted at Different Bases

Use distinct private `PathBuf` wrappers for `ProjectRel` and `HomeRel`. Constructors reject absolute paths and `Component::ParentDir`; resolution takes the corresponding base. Lexical rejection is the stated contract, not a claim of symlink containment.

### Validated Newtypes — Parse Once, Every Path

A newtype that carries an invariant has exactly one way in: a fallible constructor over a private field. Every other entry point (`FromStr`, serde, `TryFrom`) routes through it, so no path can build an unchecked value.

```rust
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(try_from = "String", into = "String")]
pub struct Email(String);
```

Implement `TryFrom<String>` with a real typed error, `FromStr` by calling that checked path, and the outbound `From<Email> for String` only. Keep fields private.

`#[serde(try_from = "String")]` makes deserialization run the same check, so JSON cannot smuggle in an invalid `Email`. Never add `impl From<String> for Email`: an infallible conversion into an invariant-bearing type is a bypass.

## Type-State State Machines

Encode the lifecycle of a value as a sequence of types. Each transition consumes the previous state and returns the next.

### HTTP Request Builder

Give RequestBuilder states NeedsUrl, NeedsMethod and Ready. `url(self, ...)` consumes NeedsUrl and returns NeedsMethod; `method(self, ...)` consumes that and returns Ready. Define `send` only on Ready. Shared optional configuration methods return Self without bypassing required transitions.

### File Handles

Use File<Open>, File<Locked> and File<Closed>. Opening creates Open; lock consumes Open and returns Locked; read/write exist only for Locked; unlock returns Open; close consumes Open. Closed exposes no operations. Retain actual RAII ownership/cleanup independently of the phantom state.

## Sealed Traits

Sometimes you want a closed set of types implementing a trait, defined by the crate, not extensible by downstream. The sealed trait pattern:

```rust
mod sealed { pub trait Sealed {} }
pub trait Renderer: sealed::Sealed {
    fn render(&self, frame: &mut Frame);
}
```

Implement both Sealed and Renderer only for the crate's permitted variants.

Downstream code cannot add new `impl Renderer for Whatever` because they cannot implement `sealed::Sealed` (its module is private). Useful when you want trait dispatch but maintain the invariant that you control all implementations.

## NonEmpty Collections

```rust
pub struct NonEmptyVec<T> { head: T, tail: Vec<T> }
```

Construction from Vec takes the first item or returns a typed Empty error. `first()` returns `&T`; length is tail length plus one. Any `len_without_is_empty` exception needs `#[expect(..., reason = "never empty by construction")]`.

## When NOT to Newtype

- For one-off internal computations where the unit lives in a single function and never crosses a boundary.
- When the wrapper does not change behavior or invariants vs. the underlying type (e.g., a `struct Count(u32)` that is only ever used in one struct).
- When `From`/`Into` conversions would be ergonomic but would defeat the purpose (if you find yourself wanting `impl From<UserId> for Uuid`, you do not want a newtype - you want a type alias).

A domain newtype never implements `Deref` to its inner type: that re-exposes every method the wrapper exists to fence off, and method resolution silently picks the inner one. `Deref` is for pointer-like wrappers (`Box`, guards, smart handles); a newtype exposes the operations it means to allow.

The cost of a newtype is one tuple struct + the impls you need. The break-even is around three uses across different functions, or any use that crosses an API boundary.

## When NOT to Use Type-State

- When the state space is small and transitions are simple (`Option<T>` and `Result<T, E>` are state machines already).
- When the type-state would force runtime branching upward (e.g., reading "should this run as Open or Locked?" from config means you store `Box<dyn FileLike>` anyway).
- When the API is consumed by code that does not know the state at compile time (heterogeneous collections, dynamic dispatch boundaries).

In those cases, regular enum-tagged states are correct. The line is: **can the call site know the state statically?** If yes, type-state. If no, enum-with-tag.
