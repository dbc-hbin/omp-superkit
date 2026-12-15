---
name: hillclimb
description: "Use for sustained improvement of one metric under fixed test conditions. Keep improvements that exceed measurement noise, do equivalent work, and pass regression checks. Declare success only when the target and minimum number of verified attempts are met. For one reported slowdown, use perf-issue."
disable-model-invocation: true
---

# Hillclimb

The lead owns the metric, experiment and verdict. For one slowdown use [Perf issue](../perf-issue/SKILL.md), for measurement alone the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md). Do not start an OMP goal, run mode or watcher.

## Set the target and freeze the harness

1. Trace the real path and architecture. Identify relevant workload dimensions such as size, history, state or concurrency. Get a realistic reproduction before iterating. Fix one metric, unit, direction, target and minimum verified attempt count. For example, require both a 50% improvement over baseline and 10 verified iterations. Samples aren't attempts. Honor user thresholds and limits. Settle gaps before editing, asking only about material choices.
2. Reuse or create one repeatable command with explicit inputs and nonzero exit on workload or correctness failure. Prove sensitivity against easier realistic cases. Revise the workload or metric if the target symptom and expected differences don't appear. Apply the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md), then freeze command, timed boundary, workload, settings, sampling, noise rules and correctness criteria. Sample enough to judge noise. Emit the metric, sample count, median, spread, completed work and error counts.
3. Before product edits, save the measured baseline and passing unchanged regression gate against the exact starting state. Never adjust either check to win. If the harness proves invalid, stop comparing, log why, recheck sensitivity and establish comparable baselines before resuming. Never combine incompatible deltas.
4. Before the first attempt, open one local trail per [Log work decisions](../log-work-decisions/SKILL.md). Use its format and one writer. Read recent entries before each attempt. Record iteration ID, hypothesis, change, raw-run pointers, work and error counts, gate output, before and after values, delta and verdict (kept, reverted or blocked). Don't stage or share by default.

## Run and decide one attempt at a time

- Predict a metric change from a specific traced mechanism. For performance, try the [seven mantras](../perf-issue/SKILL.md#performance-mantras) in order but keep Hillclimb's exit criteria.
- Make or delegate one bounded change with authorized tools and review its diff. Retain delegated results and evidence links, not raw data. Prepare independent candidates in parallel only with disjoint writes or isolated checkouts. Never time concurrent runs that interfere with one another. Recheck candidates against the accepted state if their baseline changed before integration.
- Measure before and after on the real consumer with the frozen harness. Run the candidate's regression gate. Finish verification and log the decision before dependent attempts.
- Count only gains beyond noise with equivalent successful work and a green gate. Inspection, blocked checks and changed workloads cannot prove a gain. You may keep in-scope simplifications that demonstrably preserve metric and behavior without counting them as gains. Fully revert rejects, preserving unrelated work. Keep accepted changes separately reviewable in landing order. Commit one at a time only when authorized.
- After several rejects or a plateau, revisit the mechanism and run evidence. Switch categories, revisit source or test a justified combination of near-misses as one candidate against the accepted state. Favor correctness and simplicity over larger gains. Don't repeat the same premise or stack unverified changes.

## Exit and hand off

Stop successfully only when both target and iteration floor hold. Stop at an authorized limit, material blocker or when remaining ideas cost more than they're worth. Explain any shortfall. An early win doesn't justify stopping while cheap, supported attempts remain.

Report the metric, target, iteration floor and stop reason, baseline → final with percent delta, attempted/kept/reverted counts (and any unverified attempts), one line per accepted change, the final regression and run evidence, the decision-log path, and the best next hypothesis. Follow the decision log's audit and handoff rules. For authorized PR work, hand off the accepted changes in the order they were verified via [PR verification](../verify-pull-requests/SKILL.md).

Use OMP's live tools, configured workers and existing continuation owner. An iteration floor never overrides the user's stop, execution limits or required approvals.

Source: [pstack Hillclimb at `c3fd8951`](https://github.com/backnotprop/pstack/blob/c3fd8951cf011a176f0885005688110bc66e4f8d/skills/poteto-mode/playbooks/hillclimb.md). [Attribution and license](../superstack/ATTRIBUTION.md).
