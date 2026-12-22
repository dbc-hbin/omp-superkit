---
name: programming
description: "Applies strict, modern language practice (typed errors, exhaustive match, tests that can fail) for Python, Rust, TypeScript, JavaScript, and Go. Use for work on .py, .rs, .ts, .js, or .go files, and whenever a test or spec file is written, reshaped, reviewed, or deleted: the four-question test authoring gate and the junk-test classes live here."
disable-model-invocation: true
---

# Programming

## Before editing

Read the owner, affected callers and existing tests for the behavior. Apply the host's pre-edit procedure or [pre-edit](references/pre-edit.md) if none is advertised. Reuse project tools for repeatable work. Fix the cause within scope; report unrelated defects without editing them.

Read only the matching language guides and the sections they require for this task, including for one-off scripts. Reuse complete, current reads. Project conventions take precedence over defaults. Use `read` with `skill://programming/<relative-path>`. For bundled commands set `SKILL_DIR` to this skill's observed absolute directory and run from the project root.

- [TypeScript / JavaScript](references/typescript/README.md): TS/JS variants, package.json, TS and OXC configs.
- [Python](references/python/README.md): Python, stubs and pyproject.toml.
- [Rust](references/rust/README.md): Rust and Cargo files. For `unsafe`, raw pointers, `MaybeUninit`, FFI, unsafe Send/Sync or custom lock-free primitives, also read every file in [rust-ub](references/rust-ub/README.md).
- [Go](references/go/README.md): Go, module files, golangci, Taskfile, buf and codegen inputs such as adjacent proto files.

### Additional triggers

- Writing, reshaping, reviewing or deleting tests/specs: also read the [four-question gate](references/testing/README.md#before-writing-the-authoring-gate) and [junk-test classes](references/testing/junk-classes.md). Prove new or changed tests catch the intended regression at the observable boundary.
- Logging, service entry points or error boundaries: [logging](references/logging.md). Use the designated logger; don't introduce logging to a project without it.
- Rendered web or native changes, including copy, layout, accessibility and behavior: read `skill://frontend` before editing and follow its `skill://visual-qa` handoff. Static changes need rendered QA, not an async state table. Terminal UI uses its own workflow and visual QA. A file suffix, UI folder or behavior-preserving refactor alone does not trigger UI work.

## At the decision

Use a matching native route instead of rereading an equivalent reference. Open only the relevant section when the decision arises.

- Trace the first wrong decision; if unclear use [root cause confirmation](../debugging/references/methodology/06-fix.md). For a cheap bug reproduction use the same guide's reproduction-locked fix. Implement the rule, not a fixture, hardcoded output or success-shaped fallback. If a sample-only fix could pass, use a [discriminating check](references/testing/README.md#check-for-example-only-fixes).
- Keep one owner per decision; remove duplicate logic and pass-through layers. Split by responsibility. Moving a boundary or mutable state, or repeating a workaround? [Compare ownership](references/implementation-decisions.md#compare-design-ownership).
- External inputs, adapters, types, signatures or repeated invariant checks: [boundaries and types](references/implementation-decisions.md#boundaries-and-types). Keep I/O, time and randomness at the edge. Default to immutable inputs. Handle typed failures only where actionable; never swallow them. Scope resources, cancellation, timeouts and connection pools.
- Before choosing a mechanism: [recurrence prevention](references/implementation-decisions.md#prevent-a-recurring-mistake), [retry or resume a write](references/implementation-decisions.md#retry-replay-or-resume-a-write) or [concurrent writers](references/implementation-decisions.md#concurrent-writers).
- API, storage, wire or timing/lifecycle changes affecting consumers: [change risk](skill://review-work/references/change-risk.md) before editing.
- Dependency upgrades: check changelog, Dockerfiles, CI and docs; treat 0.x minor bumps as breaking. Regenerate lockfiles with the package manager, never hand-merge. Run the project build and upgrade test gate.

Use native `ast_grep`/`ast_edit` for structural operations (`$$$` is lazy, no backtracking); use LSP for symbols. On LSP failure check status and project config, then a real source file. An empty result during indexing proves nothing. Report unavailable servers; use safe read-only text or AST inspection. Don't guess schemas, install packages or change user settings without authorization.

## Before claiming completion

1. Measure each changed source file with the language checker or [pure LOC guide](references/code-smells.md#measuring-pure-loc). A rule audit alone isn't a line count. At 200–250 code lines report the warning and propose a split before growth. Above 250 split before adding lines, except justified indivisible units or pure data tables.
2. Review the diff and applicable diagnostics. Fix or justify over three parameters (including disguised bags), redundant readbacks and negative names. Group related inputs by domain. Keep natural guards and filters. Verify actual consumer behavior, not guaranteed postconditions. For in-scope smells, more than two review issues or requested behavior-preserving cleanup, use [scoped cleanup](references/code-smells.md#scoped-structural-cleanup).
3. For changed tests review the junk classes and run project test lint or the [bundled check](references/testing/README.md#after-writing-test-your-test). Report checks and specific exceptions.

Design comparison, recurring-mistake prevention, and the added structural principles adapt pstack; see [pinned sources and MIT notice](../superstack/ATTRIBUTION.md).

For the example-only test guidance, see [attribution](../superstack/ATTRIBUTION.md#root-cause-and-fix-integrity).
