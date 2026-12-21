---
name: hillclimb
description: "Improve one metric under fixed conditions. Use Agent evals for iterative LLM tuning and Perf issue for one slowdown."
disable-model-invocation: true
---

# Hillclimb

For a single slowdown use [Perf issue](../perf-issue/SKILL.md). For measurement alone use the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md). Do not start an OMP goal, run mode or watcher.

**Tuning an LLM workflow?** Use [Agent evals](../agent-evals/SKILL.md#choose-one-path). When Ratchet runs, its gate and history replace the manual loop below. Preserve the user's target, iteration floor and limits. A stop before the target or floor is a shortfall, not success.

## Set the target and freeze the harness

1. Trace the real workload, including relevant input sizes, state, history and concurrency. Set one metric, unit, direction, target and minimum verified attempts. Samples are not attempts. Resolve only material gaps with the user.
2. Use one repeatable command that fails on incorrect or incomplete work. Confirm sensitivity on realistic contrasts and reproduce the symptom. Follow the benchmark checklist. Freeze inputs, timed boundary, settings, sampling, noise and regression criteria. Record baseline, spread, completed work, errors and passing checks before edits. If the harness changes, reestablish a comparable baseline.
3. Keep one local [decision log](../log-work-decisions/SKILL.md). Review recent entries before each attempt. Record ID, hypothesis, change, before/after, delta, work, errors, evidence paths and verdict. Don't stage or publish by default.

## Run and decide one attempt at a time

- Predict the effect from a traced mechanism. For performance try the [seven mantras](../perf-issue/SKILL.md#performance-mantras) in order.
- Make or delegate one authorized change. Review the diff and retain evidence links. Prepare parallel alternatives only with disjoint writes or isolated checkouts. Never time interfering runs. Recheck against the current accepted state.
- Measure equivalent work through the real consumer. Run regression checks and log the decision before dependent attempts. Count only gains beyond noise with passing checks. Proven neutral simplifications may stay but aren't gains. Revert rejects without disturbing unrelated work.
- After repeated rejects, revisit the mechanism. Try a different category or a justified combination as one candidate. Don't stack unverified changes.

## Exit and hand off

Success requires both target and attempt floor. Continue while useful low-cost attempts remain in scope. Stop on cancellation, limits, blockers or diminishing value. Never override approvals.

Report baseline and final metric, percent change, target, floor, stop reason, attempted/kept/reverted counts, missing checks, accepted changes, final regression evidence, log path and best next hypothesis. Keep changes independently reviewable. Commit only when authorized, in verified order. For PRs use [PR verification](../verify-pull-requests/SKILL.md).

Source: [pstack Hillclimb at `c3fd8951`](https://github.com/backnotprop/pstack/blob/c3fd8951cf011a176f0885005688110bc66e4f8d/skills/poteto-mode/playbooks/hillclimb.md). [Attribution and license](../superstack/ATTRIBUTION.md).
