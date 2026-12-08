# Data Modeling

Choose the representation from the domain and boundary; do not use untyped
dictionaries or primitive strings where a type can express the invariant.

## Container selection

| Need | Representation |
|---|---|
| External input, API request/response, file or external database data | Pydantic v2 `BaseModel` with `ConfigDict(frozen=True)` |
| Internal record | `@dataclass(frozen=True, slots=True)` |
| Expected outcomes | Union of distinct frozen dataclasses |
| Distinct ID, key, index, or unit | `NewType("Name", base)` |
| Closed values | `StrEnum`, `IntEnum`, or `Literal` as appropriate |
| Runtime dictionary required by JSON / kwargs / another API | `TypedDict`; `NotRequired` for absent keys |
| Structural capability | `Protocol` |
| Interface requiring shared method implementation | `ABC` |
| Positional tuple protocol required | `NamedTuple` |
| ORM persistence | SQLAlchemy `Mapped` model; keep API schemas separate |

Use Pydantic at trust boundaries and dataclasses for internal records. Do not
pay for repeated boundary validation throughout the domain. Prefer Protocol
over inheritance when no shared implementation is needed.

## Immutability and parsing

- Frozen, slotted dataclasses are the internal default. Mutation needs an
  explicit purpose and `# noqa: MUTABLE_OK` with its reason; see
  [README.md](README.md) for ORM and settings exceptions.
- Parse raw input into the domain type once. A boolean validity check followed
  by passing the original primitive does not preserve the invariant.
- `NewType` distinguishes meanings for the checker; it does not validate
  runtime input. Keep construction behind a parser when validity matters.
- Use boundary validators appropriate to the value (for example Pydantic
  `EmailStr`), not a toy string check presented as complete validation.
- Keep required and optional fields distinct. Model alternative states as
  variants and handle them exhaustively.

Use [type-patterns.md](type-patterns.md) for branding and narrowing, and
[error-handling.md](error-handling.md) for outcome handling.

## Sources

- [dataclasses](https://docs.python.org/3/library/dataclasses.html)
- [Pydantic](https://docs.pydantic.dev/latest/)
- [Protocol](https://docs.python.org/3/library/typing.html#typing.Protocol)
- [TypedDict](https://docs.python.org/3/library/typing.html#typing.TypedDict)
- [Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/)
