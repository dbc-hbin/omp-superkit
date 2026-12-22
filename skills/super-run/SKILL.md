---
name: super-run
description: "Execute the selected approved plan using OMP's native orchestration and progress state."
disable-model-invocation: true
argument-hint: "<plan-path-or-request>"
---

# SUPER Run

Execute the selected plan within its approved scope. Track progress in OMP, not a separate ledger or goal.

## Select and resume

Use the user's explicit selection, otherwise the unambiguous plan in context. Prefer authoritative inline content; recover a missing `local://` plan through OMP, never as a filesystem path. Inspect saved plans only as needed. Ask only if the choice still matters and remains ambiguous.

Without a plan, [prepare one](../super-plan/SKILL.md) under the existing execution request. Honor native approval gates. Planning grants no additional authority.

On resume, reconcile native progress with the approved plan, current files and evidence. Reuse verified phases whose inputs still match. Status requests do not resume paused work; notifications do not prove completion.

## Execute and verify

Preserve user ordering, dependencies, write sets, phase acceptance checks and required independent reviews. Report the plan identity, outcome, actual checks and results, artifacts, gaps and any outstanding workers or services.

Commit, push, merge, deploy, contact others or remove worktrees only with explicit authorization. Permission to work in a worktree is not permission to discard it.

## Existing runs

Read historical `doc/boulder.json` or `doc/super-run/ledger.jsonl` only on explicit resume of that run. Carry its approved scope, verified work and unmet criteria into native progress. Neither the records nor `/resume-continuation` authorize replay. Leave the records intact.
