---
name: super-run
description: "Execute the selected approved plan using OMP's native orchestration and progress state."
disable-model-invocation: true
argument-hint: "<plan-path-or-request>"
---

# SUPER Run

Execute the user's selected plan within its approved scope. OMP owns orchestration, todos, worker lifecycles, goal continuation and permissions. This entry point adds no scheduler, checkbox parser or durable run database.

## Select and resume

Use the explicitly supplied plan or authoritative inline plan first. Read a `local://` URI through OMP only when its authoritative content is absent; never treat it as a filesystem path. If the user did not select a plan, reuse the unambiguous plan in current context; inspect saved plans only when needed and ask only if a material selection remains.

With no plan, perform the necessary [planning](../super-plan/SKILL.md) under the existing execution request. Honor an active native plan approval gate. Plan creation alone never broadens execution authority.

On resume, reconcile the approved plan, native progress, retained files and actual evidence. Reuse verified work whose inputs still match. Do not restart completed phases, resume paused work from a status request, or infer completion from a notification.

## Execute and verify

- Preserve the plan's dependencies, write sets, acceptance and the user's ordering constraints. Follow native `orchestrate`, task and todo contracts; do not create a parallel progress ledger or duplicate native goal.
- Keep implementation and its meaningful checks together. Verify each delivered phase against its acceptance and record actual commands, results, artifacts and remaining gaps in the existing progress or final report.
- A failed check is evidence to diagnose. Try materially different approaches within the user's bounds; stop a blocked track when its prerequisite is unavailable, preserve unrelated work, and complete authorized independent work. Do not turn a blocker or cancelled task into a pass.
- Follow the selected Superstack playbook and its decision-reporting contract when active. Perform the plan's required independent review and real-consumer checks; do not add a fixed four-part verification ceremony.
- Commit, push, merge, deploy, contact others, or remove worktrees only within explicit authorization. A worktree request identifies where to work, not permission to discard it.

Finish with the outcome, plan identity, verification evidence, unresolved gaps, and the state of any task-owned services or workers. Let OMP manage native completion and continuation; native goal completion is not independent proof of success.

## Existing runs

Existing `doc/boulder.json`, `doc/super-run/ledger.jsonl` and saved plans are historical evidence. Read them only when the user resumes that specific run; carry forward its approved scope, completed work and unmet criteria into native progress. Do not rewrite or delete the old records, infer approval from them, or automatically continue them. `/resume-continuation` now resumes only eligible Research disk checkpoints or the native SUPER goal it previously paused.
