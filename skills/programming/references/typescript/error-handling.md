# Error Handling

## Typed failures

Use Error subclasses with typed, readonly fields for domain exceptions.
Set a stable `readonly name`, supply a useful message, and preserve the
original error using `cause` when adding context. Do not make a bare string
the only representation of a domain failure.

For expected failures a nearby caller must handle, use a discriminated result:

```typescript
type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E }
```

| Situation | Pattern |
|---|---|
| Repository/service caller must handle an expected outcome | Result / discriminated union |
| Parsing at an HTTP or CLI boundary | Parser failure translated at that boundary |
| Infrastructure failure or propagation through many layers | Throw a typed error |
| HTTP / CLI response | Narrow known errors and translate to the declared response / exit status |

Avoid passing the same Result unchanged through many layers. A local union
usually suffices; add a result library only when repeated chaining warrants it.

## Handling

Use exhaustive `switch` with `assertNever` for closed error variants; see
[type-patterns.md](type-patterns.md). Catch values are `unknown`: narrow with
`instanceof` before acting, and rethrow unknown errors. Never leave an empty
catch or merely log and swallow it. Only the top-level boundary may use the
documented `// no-excuse-ok: catch` exception from [README.md](README.md).

At an HTTP boundary, map known failures to their public status/schema. Log an
unexpected error without exposing its internals in the response.

## Async work and resources

- Use `Promise.allSettled` when partial failure is acceptable; inspect every
  result instead of silently dropping rejected work.
- Pass cancellation and deadlines as `AbortSignal`; do not introduce a bare
  `fetch` recipe that bypasses [README.md](README.md)'s client policy.
- Scope disposables with `using` / `await using` where supported.
- Verify success, expected failure, unexpected propagation, and cancellation
  at the real caller boundary.

## Sources

- [Error cause](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause)
- [Promise.allSettled](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)
