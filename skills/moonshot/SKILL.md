---
name: moonshot
description: "Moonshot Engineering for explicitly requested 10x–100x performance gains, radical codebase reduction without behavior loss, bug history to property tests, or implicit-invariant proof and counterexample audits. Not for routine fixes, features, refactors, or reviews."
disable-model-invocation: true
---

# Moonshot Engineering

Use an ambitious engineering target to question architecture, remove work that earns no place, generalize regressions, or expose hidden assumptions. Ground the work in baselines, reproducible tests, and actual contracts.

## Activation and boundaries

- **Explicit intent only.** Use `/skill:moonshot` or a request that clearly names one of the four engineering modes below. Do not route routine bug fixes, small features, ordinary refactors or reviews here. Combine modes only when the user explicitly requests it.
- **Plan before sweeping edits.** For destructive cuts or architectural rewrites, present the measured baseline, bottlenecks or removal candidates, and staged verification plan before editing. A request to execute immediately does not require a second approval for the same scope. Ask if a consequential plan choice or destructive action is not already authorized. An audit or plan-only request stops at the evidence and recommendation.
- **Use the bar to guide the search.** Report verified bounds with their scope and assumptions. Within budget, use them to rule out approaches, not to end the search while another viable candidate remains. Keep measured results separate from estimates.
- This skill does not enable Superstack, create or resume a native goal, start unattended work, or grant tools, installs, spending, commits, or publication.

## Select the mode

In Modes 1 and 2 only, use [Agent evals](../agent-evals/SKILL.md#choose-one-path) for authorized tuning of a repeatable LLM step. Measure end-to-end latency for speed or actual input tokens for prompt reduction. Hold task success, routing and output quality. Report the original target separately: cheaper calls don't prove a speedup, and fewer tokens don't prove code removal.

### Mode 1: Order-of-magnitude performance (`10x–100x faster`)

1. **Measure first.** Establish a reproducible baseline on the real workload: applicable latency percentiles, throughput, and CPU, memory, or I/O profile. Read the [shared benchmark checklist](../debugging/references/methodology/benchmark-checklist.md) from this skill's directory for comparable samples and equivalent completed work. It does not require activating Superstack.
2. **Look beyond micro-tweaks.** Trace the whole path. Consider complexity, representation and memory layout, redundant I/O, serialization, lock contention, batching, vectorization, caching and precomputation, or eliminating work altogether.
3. **Rank two to four structural options.** For each, state the estimated order of gain, complexity, and behavioral risk. Tie the estimate to the observed limiter and check what could make it wrong.
4. **Execute and verify in slices.** Rerun the exact benchmark and correctness checks after the applicable changes. Report before and after on the same workload; a faster run that did less or different work is not a win.

### Mode 2: Radical codebase reduction (`delete half without breaking behavior`)

1. **Lock down behavior.** Identify or add baseline checks for supported APIs and critical user flows before deleting anything.
2. **Find structural excess.** Check dead code and flags, unreachable paths, orphan helpers, single-implementation abstractions, pass-through wrappers, duplicate pipelines, parallel legacy routes, and custom code that existing primitives can replace. Verify real callers before classifying a path as unused.
3. **Stage cuts by risk.** Start with proven dead code, then redundant wrappers, then architectural consolidation. For each group, estimate the lines or files removed and identify the checks that preserve behavior.
4. **Remove one cohesive slice at a time.** Run its affected checks before advancing. Report the actual line and file deltas and results, not the cut-list estimate.

### Mode 3: Bug history to property tests

1. **Mine real fixes.** Read relevant commits, issue or PR references, and existing regression tests within the requested scope or time range.
2. **Group by root cause.** Turn incidents into failure classes such as round-trip serialization, idempotency, ordering, invalid state transitions, empty or Unicode inputs, or concurrency.
3. **Encode executable properties.** Use the repo's existing property-testing ecosystem or a deterministic seeded generator when no library is available. Test behavior across the class, not only the original literal.
4. **Run the affected tests.** Map each property to the historical fixes it generalizes. Report reproducible or minimized counterexamples and keep newly found product failures separate from verification failures.

### Mode 4: Implicit invariant audit

1. **Extract the assumptions.** Inspect types, state transitions, failure and retry paths, concurrency, caching, persistence, and module boundaries. State what must hold and for which callers or states.
2. **Classify every scoped invariant.** Use **Proved** only with a concrete type, exhaustive, algebraic, state-machine, or formal argument and exact code references. Use **Falsified** with a reproducible input, call sequence, or failing test. Use **Unverified** when an external guarantee or missing observation prevents either verdict; name the evidence that would settle it.
3. **Recommend hardening.** Turn fragile assumptions into explicit types, boundary checks, or properties. Implement hardening only when requested; a counterexample is not permission to fix the product.

## Choose the search strategy (lead only)

- **Modes 1 and 2: default to Standard.** Compete on the same problem under one reproducible check. Use Light for a lower-cost run or when only one orthodox and one structural hypothesis are worth comparing. Use Solo for a single viable approach or when fair competition is unavailable. Reserve Heavy for explicitly requested breadth.
- **Modes 3 and 4:** parallelize independent scopes by path, history or invariant, not competing solutions to the same problem. Use Solo for each slice.

Honor explicit presets and user and host limits. Counts are ceilings, not quotas or authorization. Reduce the lineup rather than duplicate hypotheses. Solo is one bounded attempt by the lead or one worker. The lead owns the budget, integration and final verification. Stop after the first round if the full target is verified.

| Preset | Orthodox | Moonshot | Max rounds |
|---|---:|---:|---:|
| Solo | 0 | 1 | 1 |
| Light | 1 | 1 | 1 |
| Standard | 2 | 1 | 2 |
| Heavy | 2 | 2 | 3 |

### Brief independent tracks

Freeze the user's literal target, verified baseline, workload, evaluation command, correctness and resource constraints before dispatch. A slice narrows scope, never the target. A separate criterion for keeping a partial improvement is **not** success. Never invent permission to ship less.

- **Shared context:** give the mode, full target, starting state, measured bottlenecks, hard constraints, unchanged checks and tool limits. Keep provisional thresholds and rival scores out. Never withhold a user requirement.
- **Orthodox** (ordinary task, omit `agent`): assign each a distinct high-probability hypothesis within the current design. Give any intermediate acceptance criterion and relevant comparisons privately. Request the change, evidence, risks and separable gains.
- **Moonshot** ([`moonshot-task`](../../agents/moonshot-task.md), no model override): ask which work or assumption can be eliminated and what ceiling that unlocks. Leave the method open. Give refuted options, not peers' scores or a fallback target.

Send independently ready tracks together in one native `task` batch. Specify each track's paths or history, write boundary and stop condition. Use read-only hypotheses for audits, disjoint ownership for separate edits and host-approved isolated checkouts for competing edits. Never time interfering runs. If competition is unavailable, report the limitation; don't simulate parallel results.

For example, Standard with three isolated checkouts already assigned:

```json
{
  "context": "# Goal\nMode 1. Cut POST /search p99 from 840 ms to 8.4 ms (100x). Ranking dominates.\n# Contract\nEdit only src/search/rank.ts in your checkout. Stop after one prototype or a proved limit. Preserve tests/fixtures/search/*.json responses. Report bun bench/search.ts before/after and fixture comparisons. No installs or commits.",
  "tasks": [{
    "name": "RankBatch",
    "solutionSpace": "How to batch existing score lookups without changing ordering.",
    "task": "Orthodox: batch lookups. A verified 2x is useful for integration, not success. Return the diff, risks and separable gains."
  }, {
    "name": "RankLayout",
    "solutionSpace": "How to reduce allocation and copying in the existing ranking pipeline.",
    "task": "Orthodox: improve the layout of ranking buffers. A verified 2x is useful for integration, not success. Return the diff, risks and separable gains."
  }, {
    "agent": "moonshot-task",
    "name": "SearchRankCeiling",
    "solutionSpace": "Open: which ranking work can disappear entirely?",
    "task": "Rank structural options against 100x. Memoization failed because inputs never repeat. Return the Moonshot worker report."
  }]
}
```

### Verify and decide (lead only)

1. **Reproduce.** Check diffs for weakened evaluation or lost behavior. Rerun decisive checks at the real entry point before accepting any claim. For competing tracks, show one compact table per round: baseline and each candidate, measured delta, correctness, resource limits, reusable mechanism and verdict. Mark missing or unverified results. Reject constraint violations regardless of speed.
2. **Combine competing results only when useful.** Skip synthesis on verified success. Otherwise use [Arena's base selection and graft steps](../arena/SKILL.md#phase-d-pick-a-base) on comparable candidates. Pick a compliant base, including the unchanged baseline if needed. Inspect **Transferable breakthroughs** even from rejected attempts. Isolate promising mechanisms from the cause of failure. Treat the combination as a new candidate: rerun the unchanged checks against both base and baseline, including interactions and resource limits. Never add up gains or adopt an unverified combination.
3. **Continue or stop.** Apply [Hillclimb's attempt rules](../hillclimb/SKILL.md#run-and-decide-one-attempt-at-a-time) for successive measurements. Use **Next ambition** and your own evidence; `none` ends only that worker's search. Retire refuted paths. In a remaining round, give stabilization to an orthodox track and a distinct structural leap to Moonshot. Keep the original bar and constraints, update the verified starting state, and preserve independent briefs.

Verify any authorized integration in the destination. Stop on verified success, exhausted viable hypotheses, cancellation, a blocker or the agreed limit. Do not reset the cap by relabeling a retry. If short, report the best verified result, gap and stop reason under **Outcome and proof**. Ask before expanding scope, budget or adopting a partial result outside existing authority.

## Output contract

Report **Target and baseline**, **Structural options or findings**, **Outcome and proof**, and **Remaining ceiling and risks**. Use the measure that matches the mode: benchmark delta and correctness, lines and files removed with preserved behavior, tested properties linked to bug classes, or a proved/falsified/unverified invariant table with reproducible evidence.

Source: [attribution](../superstack/ATTRIBUTION.md#moonshot).
