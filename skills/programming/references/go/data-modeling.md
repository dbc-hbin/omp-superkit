# Data Modeling — Three Layers of Validation

Go has no Pydantic. Go has no Zod. **You do not need them**, but only if you wire three layers correctly. This document is the canonical pattern.

## The three layers

| Boundary | Parse into | Owner |
|---|---|---|
| HTTP / RPC / CLI input | Wire DTO validated by `validator/v10` or `protovalidate` | Transport |
| Wire DTO | Smart-constructor domain type with unexported fields | `internal/domain` |
| Storage row | Explicitly mapped domain type | `internal/store` |

Each layer parses once, into the next layer's types. **A function in the domain layer should never receive a raw string and validate it.** If it does, the boundary above failed.


## Layer 1: HTTP boundary — `go-playground/validator/v10`

Define a wire request struct with JSON/binding tags, call `c.ShouldBindJSON(&req)`, distinguish `validator.ValidationErrors` with `errors.As`, and return field-specific validation errors separately from malformed JSON. Convert validated fields with domain constructors before calling the service with `c.Request.Context()`. Route service errors through the shared HTTP error mapper.

**Tag reference — the tags you actually use**:

| Tag | Meaning |
|---|---|
| `required` | Non-zero value |
| `omitempty` (json) | Skip if zero |
| `min=N` / `max=N` | Length (strings/slices) or value (numbers) |
| `gte=N` / `lte=N` / `gt=N` / `lt=N` | Numeric comparison |
| `email` | RFC 5322-ish email |
| `url` | Valid URL |
| `uuid` / `uuid4` / `uuid7` | UUID format |
| `alphanum` / `alpha` / `numeric` | Character class |
| `iso3166_1_alpha2` | Country code (US, KR, JP) |
| `iso4217` | Currency code (USD, KRW) |
| `oneof=a b c` | Enum of literal values |
| `dive` | Apply rules to each element of slice/map |
| `eqfield=Field` | Cross-field equality (e.g., password confirm) |

### Custom validators — register at startup

Register custom rules once at startup with `binding.Validator.Engine().(*validator.Validate)` and `RegisterValidation`. Check registration errors; the validation function receives `validator.FieldLevel`.

Use sparingly. Most domain rules belong in smart constructors, not validators.


## Layer 2: Domain — smart constructors

Covered in detail in `type-patterns.md`. Recap:

See [smart constructors](type-patterns.md#2-smart-constructors-with-unexported-fields--the-go-answer-to-pydanticzod). For example, `NewUsername(raw) (Username, error)` trims and checks the input before constructing `Username{raw: ...}`.

**Rule**: every domain type that has invariants has:

1. An unexported field holding the raw form.
2. A `New<Type>(raw) (<Type>, error)` constructor as the sole entry point.
3. A `String() string` for printing.
4. `MarshalJSON` / `UnmarshalJSON` if it crosses a JSON boundary outside HTTP handlers (e.g., logging payloads, queue messages).
5. Optionally: `Scan` and `Value` for `database/sql` interop (rare with sqlc).


## Layer 3: Storage — sqlc rows ↔ domain types

sqlc generates row structs from `.sql` files. **Do not put validation tags on them.** Map between sqlc rows and domain types explicitly:

Use explicit `rowToDomain` functions. Reconstruct invariant-bearing fields with their domain constructors; invalid stored values are DB-invariant errors, wrapped with useful row context and `%w`. Keep raw storage representations out of service signatures.

The mapping is verbose. **That is the point.** Each field is a deliberate choice; refactors flag every site.


## Discriminated unions (sum types) at the boundary

When a wire payload has variants (e.g., `{"type": "user.created", ...}` vs `{"type": "user.deleted", ...}`):

```go
type EventDTO struct {
    Type    string          `json:"type" binding:"required,oneof=created deleted updated"`
    Payload json.RawMessage `json:"payload" binding:"required"`
}
```

Switch on the validated discriminator, decode only that payload's variant, and return the sealed domain interface. Reject unknown tags; preserve decode errors with `%w`.

The `exhaustive` linter on the switch + the `oneof` validation tag together cover both "unknown type" and "unhandled variant".


## Enums — typed string consts, not iota

```go
type Status string
const (
    StatusPending Status = "pending"
    StatusActive Status = "active"
    StatusClosed Status = "closed"
)
```

At JSON ingress, decode a string, check it against the declared constants, then assign. Do not construct a valid-looking domain enum from an unchecked cast.

**Never use `iota` enums for anything that crosses a wire boundary.** They serialize as integers, which (a) breaks debuggability, (b) makes reordering enum values a silent breaking change.

Use the validator tag `binding:"oneof=pending active closed"` to enforce at the HTTP boundary.


## Nullable fields — `*T` vs sentinel

Three choices, in order of preference:

1. **Sentinel zero value**: `Age int` with `0` meaning "unknown". Works when zero is genuinely unreachable as a valid value.
2. **`sql.Null<T>`** for DB columns: `sql.NullString`, `sql.NullInt64`, `sql.NullTime`. sqlc generates these for nullable columns.
3. **`*T`**: only when you need to distinguish "not provided" from "set to zero" in a JSON payload (PATCH semantics).

```go
// PATCH payload — `*string` discriminates absent vs empty
type UpdateUserRequest struct {
    Email    *string `json:"email,omitempty"`
    Username *string `json:"username,omitempty"`
}
```

Avoid `*T` in domain types — it bloats every consumer with nil checks. Keep `*T` at the boundary, unwrap on the way in.


## Common AI-generated antipatterns this rejects

| Bad | Why | Good |
|---|---|---|
| `func handle(req map[string]any)` | No types, no validation | Define a struct, parse with `validator` |
| `if email != "" { ... }` inside domain | Validation in the wrong layer | Make `email Email`, no check needed |
| `type Status int` with `iota` for wire field | Silent breaking on reorder | `type Status string` with const literals |
| Struct tags `json:"email,string"` (the `,string` coercion) | Magic coercion hides bad input | Strict parsing, fail-fast |
| `json.Unmarshal` then range-check after | Two-step "validate after parse" | Use `validator` tags or custom `UnmarshalJSON` |
| Reusing handler DTO as the domain type | Couples wire format to business logic | Two distinct types, explicit mapping |


## Sources

- go-playground/validator: https://github.com/go-playground/validator
- gin binding internals: https://github.com/gin-gonic/gin/blob/master/binding/json.go
- Parse, don't validate: https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/
- sqlc with custom types: https://docs.sqlc.dev/en/latest/howto/overrides.html
