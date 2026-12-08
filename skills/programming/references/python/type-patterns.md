# Type Patterns

## Distinct primitives

Use `NewType` for IDs, indices, keys, and units whose accidental interchange
would be a bug. Do not brand ephemeral local arithmetic without a safety gain.

```python
from typing import NewType

UserId = NewType("UserId", int)
MovieId = NewType("MovieId", int)
Seconds = NewType("Seconds", float)
Milliseconds = NewType("Milliseconds", float)
```

A checker must reject a `MovieId` where `UserId` is required and a
`Milliseconds` where `Seconds` is required. Construction does not validate
input; use a boundary parser for runtime invariants.

## Constants, aliases, and closed values

- Annotate module constants with `Final`. Values that vary at runtime belong
  in parameters or configuration.
- Name repeated unions/generic shapes. Use `type Alias = ...` on Python 3.12+;
  use `TypeAlias` on older supported versions.
- Use `StrEnum` for serialized strings, `IntEnum` for numeric codes, and
  `Enum` for pure labels. Use `@unique` when aliases are not part of the domain.
- Use `X | Y` and `X | None`; do not introduce `Union` / `Optional`.

## Narrowing

Use `isinstance`, explicit `is None`, and exhaustive `match` rather than
`cast`. See [error-handling.md](error-handling.md) for `assert_never`.

Use a `TypeGuard` for a custom predicate only when its implementation proves
the promised type. On Python 3.13+, `TypeIs` can narrow both branches:

```python
from typing import TypeIs

def is_str(value: str | int) -> TypeIs[str]:
    return isinstance(value, str)
```

Do not substitute an incomplete email or schema predicate for real boundary
validation. Prefer parse functions that return the validated domain value.

## Sources

- [NewType](https://docs.python.org/3/library/typing.html#newtype)
- [Final](https://docs.python.org/3/library/typing.html#typing.Final)
- [TypeGuard](https://docs.python.org/3/library/typing.html#typing.TypeGuard)
- [PEP 604](https://peps.python.org/pep-0604/)
- [PEP 742](https://peps.python.org/pep-0742/)
