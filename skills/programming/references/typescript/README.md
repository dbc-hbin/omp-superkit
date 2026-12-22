# TypeScript / JavaScript

Use this for TS, JS, their module and JSX variants, scripts, package manifests and tooling. Keep the project's stack and configuration. Apply strict rules to new code without reworking unrelated code. JS follows the same lint, formatting and copy rules; type-only rules and compiler gates apply to TS and checked JS.

## Hard rules

1. **Readonly by default** — all `type`/`interface` properties are `readonly`. Arrays are `readonly T[]`. Mutable only when mutation is the documented purpose.
2. **Branded types for distinct IDs** — `type UserId = Brand<string, "UserId">`. Never pass raw `string` where a branded type exists.
3. **Exhaustive switch** — every `switch` on a discriminated union ends with `default: assertNever(x)`. No fall-through.
4. **No any** — `any` is banned in annotations, returns, and parameters. Use `unknown` and narrow.
5. **No type assertions** — `as any`, `as unknown` banned. `as const` and `satisfies` are fine.
6. **No non-null assertion** — `x!` is banned. Use narrowing or optional chaining (`x?.y`).
7. **No @ts-ignore / @ts-expect-error** — fix the type.
8. **No enum** — use `as const` objects + literal union types.
9. **Schemas at boundaries** — external input (API, user, file) → the project's runtime schema and inferred type. Internal → plain types. Zod examples illustrate the new-project default.
10. **Typed errors** — Error subclasses with typed fields. No `throw new Error("bare string")` for domain errors. Use Result for expected failures within 1-2 call levels; throw for propagation across many layers.
11. **as const for constants** — module-level constant objects and arrays use `as const`.
12. **import type** — type-only imports use `import type`. Enforced by `verbatimModuleSyntax`.
13. **Named exports only** — no `export default`. Exception: framework requirement (Next.js pages, etc.).
14. **No empty catch, no catch-and-swallow** — every `catch` block must either (a) narrow the error with `instanceof` and handle each case, or (b) re-throw. Empty catch blocks and `catch (e) { console.error(e) }` without narrowing or re-throw are banned — they hide bugs. At top-level boundaries (CLI entry, HTTP handler), opt out with `// no-excuse-ok: catch`.
15. **Scope resources and cancellation** — use `using` / `await using` for disposable resources. Pass cancellation and timeouts as `AbortSignal`.
16. **Parameters are never reassigned** — produce a new value.

Production HTTP: use `ky` by default or direct `undici` for high volume or pooling. No bare `fetch()`, `axios` or `node-fetch`. Use the project's schema library rather than installing one for a single guard.

## Read only for the affected decision

- New project, scaffold, stack or library choice: [bootstrap and defaults](bootstrap.md). Do not load setup guides for an ordinary edit.
- Compiler setup: [strict tsconfig](tsconfig-strict.md). Lint or format setup, JS-only fallback or rule mappings: [OXC](oxc-lint.md). New setups use oxlint + oxfmt with `no-em-dash-copy` and `require-suppression-reason`. Rewrite paired em dashes as parenthetical or comma-delimited asides, not colon chains.
- Model or signature decisions: [boundaries and types](../implementation-decisions.md#boundaries-and-types) and [data modeling](data-modeling.md). Strengthen collections only for real invariants; preserve valid empty inputs.
- Branding, narrowing, `satisfies` or exhaustive handling: [type patterns](type-patterns.md).
- Failure handling, propagation or cancellation: [typed errors](error-handling.md). Shipped diagnostics: [logging](../logging.md).
- Hono API or OpenAPI: [backend setup](backend-hono.md).

## In tests

Apply the [test gate](../testing/README.md) at the real boundary. Never reach private members through brackets. Check fixture isolation and disposables where relevant; verify UI behavior in the running UI. Only these test overrides are allowed: `expect()` assertions, magic numbers for data, and mutable fixtures for setup and teardown. Configure them in `.oxlintrc.json` overrides.

## No-excuse audit

After editing TypeScript files, run `bun run "$SKILL_DIR/scripts/typescript/check-no-excuse-rules.ts" <changed TypeScript files>` from the project directory so it can resolve the project's `typescript`.

Use the script's diagnostics for rule IDs and [the OXC mapping](oxc-lint.md) for overlap with Oxlint. Reserve `// no-excuse-ok: any` for justified annotation exceptions and `// no-excuse-ok: catch` for top-level error boundaries; fix the type or handler elsewhere.

Keep the project's checks, including strict `tsc --noEmit` (or adopted `tsgo --noEmit`). The default Bun CI gate is `bunx oxlint --type-aware --deny-warnings && bunx oxfmt --check && bunx tsc --noEmit && bun test`. Use the installed type-aware companion where supported; otherwise use syntax lint plus the compiler.

TypeScript modeling and call-contract guidance adapts pstack's TypeScript practices. See [pinned source and MIT notice](../../../superstack/ATTRIBUTION.md).
