---
name: solve-open-ended-tasks
description: "Design and run an auditable playbook when no narrower workflow fits, with a baseline, hypothesis loop, and decision trail."
disable-model-invocation: true
---

# Solve open-ended tasks

Use for substantial migrations or multi-part changes only when no narrower workflow resolves execution uncertainty. Write a reviewable playbook before product edits.

## Start

Start with [verification at the real consumer](skill://superstack/references/principles/verify-at-real-consumer.md) and [sequencing verifiable units](skill://superstack/references/principles/sequence-verifiable-units.md). Read design and ownership procedures when needed. In the current tracker, if available, list applicable principle reads first, then Frame, Design, Run, Log and Verify. Don't start a new execution mode.

## Frame

State the real input, behavior, affected consumers, falsifiable done condition, approximate unit count, work per unit and blockers. Tighten gates and retain more evidence when impact or reversibility is uncertain. One comparison may suffice internally for a reversible change. External contracts need explicit evidence and rollback criteria.

Show scope and tradeoffs before a long run. Set a checkpoint and stop condition for long or unattended work. Continue independent authorized work pending decisions. Neither checkpoints nor silence authorize more spend, deployment or irreversible changes.

## Design the playbook

Plan units you can verify and land independently. Test the riskiest unknown first. Put shared prerequisites and checks before features. Capture a pre-change baseline and compare old and new with the same check.

For consequential, hard-to-reverse choices, complete [Design code architecture](skill://design-code-architecture) including Arena before deciding. If blocked, name the open decision and continue only independent authorized work. Skip design for settled mechanical steps.

Honor user order and dependencies. Parallelize only independent units with separate owned outputs or approved isolated checkouts for writers. For contested ownership apply [separate before serializing shared state](skill://superstack/references/principles/separate-before-serializing-shared-state.md).

For an authorized, repeatable LLM subtask with fixed inputs, a grader and a measurable target, use [Agent evals](../agent-evals/SKILL.md#choose-one-path) for that unit's tuning loop only. Keep deployment, external writes and other units outside the loop. A Ratchet keep selects a candidate, not a verified phase. Check it at the real integration boundary before unblocking dependents.

Record each phase's input, hypothesis, bounded action, evidence gate and rollback or next step. For plan-only requests, stop here. Otherwise list units under Run in the tracker.

## Run and record each experiment

1. Name confirming and refuting observations. Make the smallest authorized change that distinguishes them.
2. Inspect the real artifact against the fixed baseline and gate, not the worker's claim. Pair delegated work with an authorized independent reviewer when available. Otherwise the lead checks evidence and reports the lack of independence. Question easy passes by checking what the measurement exercises. Discard results that circumvent the gate and clarify the contract before retrying. Fix flawed gates separately without relaxing the bar.
3. Mark each unit **VERIFIED**, **NOT VERIFIED**, or **INCONCLUSIVE**. Keep only advances that meet the gate and preserve required behavior. Discard only the failed experiment's separable changes. Block dependents until verification passes.

## Keep the audit trail

Use [Log work decisions](skill://log-work-decisions) for phase decisions, evidence and verdicts. Link the Ratchet history instead of copying rounds. Keep the trail local unless inclusion is authorized and the diff alone cannot support review.

## Hand back

Verify the integrated product against the original done condition. Unit checks don't suffice. Apply [Enforce recurring rules](skill://superstack/references/principles/enforce-recurring-rules.md) to in-scope repeats or name the missing enforcement. Return the playbook, rigor and rationale, trail location, verified outcome and open or inconclusive work.
