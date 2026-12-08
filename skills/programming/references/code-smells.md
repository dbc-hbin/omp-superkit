# Code Smells

A smell prompts a design review. Fix it within the authorized scope or give a
specific reason to retain it; unrelated smells remain findings.

## Scoped structural cleanup

Name the path, structure, and inputs/outputs/side effects that must remain.
Find the owning decision and real callers, then establish a behavior baseline.
Delete proven dead/redundant paths and consolidate duplicated decisions or
split cohesive responsibilities. If a cutover changes a supported contract,
use [change-risk review](../../review-work/references/change-risk.md).
Rerun the relevant checks at the same boundary and report unverified behavior.

## Smell 1 — File exceeds 250 pure LOC

Use 250 **code** lines as the review threshold; comments and blank lines do
not count.

### Measuring pure LOC

```bash
awk '!/^[[:space:]]*$/ && !/^[[:space:]]*(\/\/|#|--)/' <file> | wc -l
cloc --by-file <file>
```

The awk command is an approximation; use the `cloc` code column when block
comments matter.

- Split a new file before its first commit if it would exceed the threshold.
- When adding code to an oversized file, separate the touched responsibility
  before expanding it.
- If only reading an oversized file, report a concrete split as a finding;
  keep any change within the user's authorized scope.
- Split by responsibility, not numbered chunks or equal line counts.
- Barrels (`__init__.py`, `mod.rs`, `index.ts`) contain re-exports only.
  Avoid generic `utils` / `helpers` / `common` logic dumps.
- A test file is not exempt merely because it has many cases: group by subject
  or behavior.
- Consider imminent growth before letting a near-limit file expand further.

### Acceptable exceptions (rare, require justification)

Generated output is exempt in `dist/`, `target/`, or `__generated__/`.
A pure data table or truly indivisible unit may exceed the threshold with a
concrete `// allow: SIZE_OK — <reason>` justification.

## Smell 2 — Function with more than 3 parameters

Check whether responsibilities are mixed or inputs form a domain concept.
Do not hide the same inputs in a map, untyped kwargs/rest arguments, or a
single-use options bag solely to satisfy the count.

Group related values into a typed, named concept, such as identity, shipping
details, or organizational placement. A genuine reusable configuration with
meaningful defaults (`HttpClientConfig`, `RetryPolicy`) is appropriate.
If four or more independent inputs remain necessary, explain why they cannot
be grouped coherently. Do not invent an abstraction that adds more reader
work than it removes.

## Smell 3 — Redundant verification after an operation

Remove checks that merely restate a trusted synchronous operation's guaranteed
postcondition, such as assigning a local value then comparing it to itself,
or removing a key from a private map then checking that same map again.

Distinguish those tautologies from verifying a boundary contract. An accepted
remote request, deferred transaction, generated artifact, or concurrent
system may not establish the consumer-visible result. Retain checks required
by that uncertainty and by the task's verification gate; do not use this smell
to bypass verification at the real consumer.

Avoid read-after-write/delete round trips when the operation's actual contract
already proves the required result. If the operation violates that contract,
fix its owner rather than distributing defensive checks among callers.

## Smell 4 — Negative-form names and conditions

Name the property directly: `isValid`, `hasItems`, `hasAuth`, `canProceed`.
Avoid double negatives such as `!isNotReady`. Rename and invert branches
together so behavior is preserved.

Negation remains appropriate for early rejection, filtering out expired
items, and domain error states (`Error`, `Failed`, `Timeout`). Do not
replace natural domain terms with contrived positive wrappers.
