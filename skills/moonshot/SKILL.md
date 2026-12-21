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
- **Use the bar to guide the search.** The bar sets the direction even when it is out of reach. Report verified bounds with their scope and assumptions. Use them to rule out approaches, not to end the search while another candidate remains. Keep measured results separate from estimates.
- This skill does not enable Superstack, create or resume a native goal, start unattended work, or grant tools, installs, spending, commits, or publication.

## Select the mode

In Modes 1 and 2 only, route authorized iterative LLM tuning through [Agent evals](../agent-evals/SKILL.md#choose-one-path). Use Ratchet for the repeatable model step, not the entire project. Measure end-to-end latency for speed or actual input tokens for prompt reduction. Hold task success, routing and output quality. Report the original target separately: cheaper calls don't prove a speedup, and fewer tokens don't prove code removal.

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

## Delegate a bounded slice

When a materially independent investigation can help, use the native [`moonshot-task` agent](../../agents/moonshot-task.md) if available and permitted. The lead owns the target, integration and final verification. A worker's result alone is not proof.

### Send the full bar every time

- Put the user's literal bar in every assignment, such as `100x lower p99` or `half of src/ deleted`. A slice narrows the scope, never the target. Do not lower the bar to what the last result made look feasible.
- Ask for the ceiling of the slice against that bar. A worker that only reports a safe 2x has answered a smaller question than the one it was given.
- Give the mode, exact path or historical range, current verified baseline, preserved behavior, allowed tools and writes, and options already refuted. Leave the method open.
- Use owned or disjoint write scopes for experiments. Omit model overrides so the worker uses the operator's SLOW role.

For example, a Mode 1 slice through the native `task` tool looks like this:

```json
{
  "context": "# Goal\nCut p99 latency of POST /search on bench/search.ts from 840 ms to 8.4 ms (100x) on the same workload.\n# Contract\nPreserve response bodies for tests/fixtures/search/*.json. Writes only under the worker's own checkout. No installs, commits or publication.",
  "tasks": [{
    "agent": "moonshot-task",
    "name": "SearchRankCeiling",
    "solutionSpace": "Open: which structural change to ranking offers the largest verified gain toward the 100x bar, given the constraints.",
    "task": "# Target\nMode 1. Scope: src/search/rank.ts and its callers. Verified baseline: 840 ms p99, ranking 610 ms of it. Refuted: memoizing scoreDoc (no gain, inputs never repeat).\n# Change\nFind the limiter, rank structural options against the full 100x bar, and prototype the strongest one in your scope.\n# Acceptance\nReturn the Moonshot worker report with bench/search.ts before and after on the same workload."
  }]
}
```

### Turn each report into the next assignment

The worker returns the four headings of the [output contract](#output-contract) plus **Next ambition**. Merge the first four into your own report. Use **Next ambition** to choose the next assignment:

1. Rerun the decisive check from **Outcome and proof** at the real entry point. Adopt only what you reproduce.
2. Measure the remaining gap from the verified result to the original bar, not from the worker's estimate.
3. Choose the best remaining structural candidate. Use **Next ambition** and your own findings; a worker's `none` only means that worker found no candidate. Send the original bar, the new verified baseline, and the options refuted so far. If the slice needs scope or permission you lack, ask the user for it.

### When to stop the search

Respect user limits and Ratchet's stop decision for its experiment. Otherwise continue while a structural candidate remains in scope, even if the bar looks unreachable. Under **Outcome and proof**, report the best verified result, the gap to the original bar and why the search stopped.

## Output contract

Report **Target and baseline**, **Structural options or findings**, **Outcome and proof**, and **Remaining ceiling and risks**. Use the measure that matches the mode: benchmark delta and correctness, lines and files removed with preserved behavior, tested properties linked to bug classes, or a proved/falsified/unverified invariant table with reproducible evidence.

Source: [attribution](../superstack/ATTRIBUTION.md#moonshot).
