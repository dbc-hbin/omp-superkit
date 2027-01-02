---
name: spec-driven-development
description: "Define the behavior to change and preserve, then check the result against the request. Use for features, behavior or contract changes, and cross-module refactors."
disable-model-invocation: true
---

# Spec-driven development

Use the current request and its explicit revisions. Skip routine fixes that restore known behavior, mechanical edits and read-only work. If explicitly asked for a spec or assessment only, deliver it and stop. This skill grants no authority to implement.

## Delta Spec — before editing or delegating

Keep a short working contract in context or in the existing plan. Do not require plan mode, create a second task list or write a spec file unless requested.

- **Change:** Identify the intended difference from current behavior, including additions and removals. For a refactor, name the structural change.
- **Preserve:** Identify existing callers, scenarios and compatibility guarantees that must still work. State what is out of scope.
- **Acceptance:** For each change and preservation constraint, identify an observable outcome and the smallest check that distinguishes it from a regression. Include the closest unchanged case.

Use existing specs, code and tests to establish the baseline. Keep assumptions and unspecified implementation choices out of the requirements. Ask only if a remaining decision materially changes the result. Pass each worker just its assigned constraints and checks.

## Converge — before reporting completion

Compare the actual result and current evidence with the original request, its revisions and the preservation constraints, even if every TODO is checked. Look for missing, partial, contradictory and unrequested changes.

Fix confirmed gaps within the authorized scope and repeat affected checks. Do not rewrite the contract to fit the implementation or undo unrelated changes. If evidence is missing or scope is disputed, report the specific gap instead of claiming completion. Keep the comparison internal unless the user requests it or a finding affects the result.
