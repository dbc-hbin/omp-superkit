---
name: super-plan
description: "A decision-complete plan through OMP's native planning flow. Explicit planning only; no implementation."
disable-model-invocation: true
argument-hint: "<planning-request>"
---

# SUPER Plan

Produce one decision-complete plan covering every requested outcome. For each phase, specify affected files or state, dependencies and their rationale, decisions, assumptions, deliverable and exact check with expected evidence.

The TUI command requests OMP plan mode; `/skill:super-plan` uses the current mode. Follow the active mode:

- **Native plan mode:** Follow its read-only guard, required sections and [native submission contract](../super/references/omp-contract.md#native-plan-submission). Keep a single canonical plan. No parallel draft, approval ledger or `doc/plans/` copy.
- **Outside plan mode:** Reply with the plan unless a document was requested. Ground it in inspected evidence; ask only about material owner decisions.

Plan diagnosis before prescribing a retry, timeout, lock or cap without a known cause and scope. If independent review is required, obtain it on the current plan and record findings and disposition. Self-review does not count.

## Submit and hand off

Identify the plan, open decisions, review result and next authorized action. Stop for plan-only requests. An enclosing execution request can already authorize the next step, subject to native approval. `/super-run` accepts the selected plan without reformatting it.
