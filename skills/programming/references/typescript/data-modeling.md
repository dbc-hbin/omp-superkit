# Data Modeling

Follow [Boundaries and types](../implementation-decisions.md#boundaries-and-types)
and the [TypeScript rules](README.md). Choose types from real caller invariants.
Reuse the repository's runtime schema library. Zod is the default for a new setup
and the example syntax below, not a dependency to add for a single guard.

## Construct selection

| Need | Representation |
|---|---|
| External input: API, user, or file | Project schema + its inferred type |
| Internal record | `type` with `readonly` properties |
| Alternative states or outcomes | Discriminated union |
| Implementation contract / declaration merging | `interface` |
| Closed constants | `as const` object or array + literal union |
| Distinct ID or unit | Branded type |
| Key-value map | `Record<K, V>` or a suitable index signature |

Default to `type` for internal shapes, unions, intersections, and mapped types.
Use `interface` when extension, implementation, or declaration merging is
needed. Keep runtime schemas at trust boundaries; internal values use plain types.

## State and collections

Properties and arrays are readonly by default. Mutation needs an explicit
owner and purpose, such as framework state, an accumulator, or ORM updates.
`Readonly<T>` is shallow; do not label it a deep-readonly transform.

Model alternatives with a discriminant and keep each variant's required
fields together. Avoid combinations of optional fields that admit invalid
states. Consumers must handle variants exhaustively.

Strengthen a collection only when its current type admits a value that
violates an actual caller invariant. Keep `readonly T[]` when empty input is
valid. If non-emptiness is guaranteed and callers otherwise need `!`, a cast,
or an impossible-empty throw, construct/parse `readonly [T, ...T[]]` at the
invariant's owner. Do not narrow a public input that legitimately accepts an
empty collection.

When adjacent elements form a pair, use `readonly (readonly [T, T])[]` so a trailing unpaired value cannot be constructed. For a time range with a nonnegative span, parse the duration at the boundary and derive the end from the start and validated duration. A plain number still admits negative values.

## Parse, don't validate

Parse external data into the type used downstream. Checking a raw string and
then passing that same unconstrained string loses the guarantee. Branded
boundary schemas can retain it:

```typescript
import { z } from "zod"

const EmailSchema = z.string().email().brand("Email")
type Email = z.infer<typeof EmailSchema>
```

Construct the value with `EmailSchema.parse(rawInput)` (or handle
`safeParse` explicitly); do not assert the brand onto unvalidated input.

Use the project's schema for external `unknown` and its inference helper for the downstream type (`z.infer` with Zod). When a contract already exists, select from its exported type or signature with `Pick`, `Omit`, `Parameters`, `ReturnType`, `Awaited`, or `typeof`. Keep one definition of the shape.

Inside typed code, narrow variants by their discriminant first. Use property presence, `typeof`, or `instanceof` when they express the distinction. An `isX` or `hasX` predicate must verify every part of its claim. Use the [type patterns](type-patterns.md) for exhaustive handling and `satisfies`.

For calls with swappable arguments of the same type, use a named options object such as `move({ from, to })`. Keep simple or measured hot-path calls positional when that better fits the caller.

## Sources

- [TypeScript object types](https://www.typescriptlang.org/docs/handbook/2/objects.html)
- [Zod](https://zod.dev)
- [Type vs interface](https://www.totaltypescript.com/type-vs-interface-which-should-you-use)
- [pstack source and MIT notice](../../../superstack/ATTRIBUTION.md)
