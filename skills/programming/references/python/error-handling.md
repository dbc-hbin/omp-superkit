# Error Handling

Represent failures with typed data and handle them at the layer that can act.

## Outcomes and exceptions

| Situation | Contract |
|---|---|
| Nearby caller must handle an expected outcome | Return a union of distinct frozen result types |
| Boundary parsing fails | Raise a typed exception with useful fields |
| Infrastructure failure cannot be handled locally | Propagate an exception to its owning boundary |
| Failure would pass unchanged through several layers | Prefer a typed exception over repeated union forwarding |
| HTTP / CLI boundary | Translate domain failures to the declared response / exit behavior |

Keep exception hierarchies shallow. Catch a specific subtype where recovery
is possible, or the application base error at a boundary. Avoid bare message
strings as the only error representation.

For dataclass exceptions, define `__str__` explicitly so logs contain the
relevant fields; verify the rendered message and propagation behavior.
Do not depend on incidental `Exception.args` initialization.

## Exhaustive matching

Dispatch closed variants with `match`, ending in `assert_never`:

```python
from dataclasses import dataclass
from typing import assert_never

@dataclass(frozen=True, slots=True)
class Success:
    value: str

@dataclass(frozen=True, slots=True)
class NotFound:
    pass

def describe(result: Success | NotFound) -> str:
    match result:
        case Success(value=value):
            return value
        case NotFound():
            return "missing"
        case _ as unreachable:
            assert_never(unreachable)
```

Adding a variant must produce a type-checking failure at every incomplete
consumer. Boolean conditions remain ordinary `if` statements. Follow the
no-`Any`, no-`cast`, no-ignore, and broad-exception rules in
[README.md](README.md).

## Resource safety

Use `with` / `async with` for resources with close, shutdown, disconnect, or
release operations. Custom context managers need cleanup in `finally`;
async cleanup must await completion and respect cancellation.

Network resources use [httpx2-optimization.md](httpx2-optimization.md), not a
second bare-client recipe. See [async-anyio.md](async-anyio.md) for task-group
error propagation and bounded shielded cleanup.

## Sources

- [assert_never](https://docs.python.org/3/library/typing.html#typing.assert_never)
- [contextlib](https://docs.python.org/3/library/contextlib.html)
- [match](https://docs.python.org/3/reference/compound_stmts.html#the-match-statement)
