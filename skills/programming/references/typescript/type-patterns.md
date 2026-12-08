# Type Patterns

## Branded types

Use brands for IDs, indices, and units whose interchange would be a bug.
At boundaries, construct brands through validation rather than an assertion:

```typescript
import { z } from "zod"

const UserIdSchema = z.string().uuid().brand("UserId")
type UserId = z.infer<typeof UserIdSchema>
```

A `UserId` must not accept an `OrderId` or an arbitrary string. Keep parsing
at the owner of the invariant; do not repeatedly validate internal values.

## Constants and shape checks

- Use `as const` for closed constant objects/arrays, then derive the literal
  union from their values. Do not use `enum`.
- Do not close an open-ended or user-defined set just to obtain a union.
- Use `satisfies` to check a value's shape while retaining its inferred type.
  It does not perform runtime validation.
- `as const` is a type-level constraint, not runtime freezing.

## Discriminated unions and exhaustiveness

Keep each variant's fields beside its discriminant. Every switch over the
closed union must end in `assertNever` so a new variant breaks incomplete
consumers at type-check time:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${JSON.stringify(value)}`)
}

type Outcome =
  | { readonly kind: "ok"; readonly value: string }
  | { readonly kind: "missing" }

function describe(outcome: Outcome): string {
  switch (outcome.kind) {
    case "ok":
      return outcome.value
    case "missing":
      return "missing"
    default:
      return assertNever(outcome)
  }
}
```

## Narrowing and imports

Use `typeof`, `instanceof`, `in`, equality checks, and discriminants to
narrow `unknown` or unions. A custom predicate must prove the type it promises.
Do not silence a missing proof with `any`, a cast, or a non-null assertion.

Use `import type` for type-only imports (or the `type` specifier in a mixed
import); `verbatimModuleSyntax` enforces this. Prefer standard utility types
such as `Pick`, `Omit`, `Record`, `Extract`, and `Awaited` when they
express the actual contract without a new abstraction.

## Sources

- [TypeScript narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
- [Template literal types](https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html)
- [as const](https://www.totaltypescript.com/as-const)
