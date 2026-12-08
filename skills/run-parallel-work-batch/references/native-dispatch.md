# Parallel work batch: frame, fan out, collect, report

Use a finite parallel batch to cover distinct scopes, race independent attempts, or do both, then return one report. Before launch, put Frame, Fan out, Aggregate, and Report in the available task tracker. The lead owns the batch. Keep a small coherent task together. Use explicit [SUPER Graph](../../super-graph/SKILL.md) for a durable dependency graph, [SUPER Research](../../super-research/SKILL.md) for explicit deep research, and [review-work](../../review-work/SKILL.md) for a completed-work gate. Preserve any explicitly selected workflow and user-ordered steps.

## 1. Frame

- Name what must be true when done and whether the deliverable is a report, candidate artifacts or an authorized change. Choose **partition** (one worker per useful independent slice), **race** (independent attempts on the same input), or **mixed** (distinct slices with a race inside one or more). Cover every required slice; don't pad the batch to a quota or split tightly coupled work.
- For a race, read [comparison](../../compare-approaches/SKILL.md) and fix the common input, relevant conditions, acceptance and tie/missing-output rules before dispatch. Choose **first pass** (first candidate observed to meet the bar), **rank all** (compare all valid results in order of quality), or **best-of** (choose the strongest valid result). In a mixed run, state the rule for each race group. Give candidates the same brief and equivalent inputs and constraints except for the variable under test. Keep them independent and preserve blinding when the comparison calls for it.
- Bind the brief to the exact checked input: full SHA or base/head pair, plus a digest or immutable snapshot of relevant staged, unstaged and untracked content when dirty. For measurements specify the actual method, workload, what counts as one sample, sample count, order and conditions.

## 2. Fan out

- Dispatch all independently ready items in one native `task` batch when the live schema exposes `tasks[]`. Otherwise use the host's advertised dispatch contract. Give each worker its exact slice or race arm, common inputs, permitted effects, open decisions, acceptance criterion and required evidence. Workers return to the lead for integration. Dispatch dependent work after its prerequisite is verified.
- Select roles and models through OMP's live task schema and host guidance. For a model race, identify each arm's model before launch. An omitted model uses the host's default resolution. Record an unavailable required arm or specialist as a gap.
- Give writers disjoint outputs or isolated checkouts containing the same baseline. If you perform the work sequentially, report sequential coverage.
- Request the checked input identity, method, evidence anchors and a `PASS`, `ISSUES` or `BLOCKED` assessment. For `ISSUES`, return every substantiated in-scope finding. Preserve a specialist's own result format and map it in the parent report. Follow native completion or waiting guidance until each job has a terminal result.

## 3. Aggregate

- Drain the batch and inspect each terminal result and the relevant artifacts, even when the race already has a winner. Record dropouts and continue collecting unaffected results. Reject a receipt that omits or mismatches the pinned input or required method. After terminal collection, allow one authorized recovery attempt per missing or invalid slice on the same pinned input and method. If the artifact already exists and only its evidence is missing, recheck it read-only. If a required artifact is missing and no unresolved effects could be duplicated, dispatch one permitted replacement with the same brief and a fresh isolated output. Determine what took effect before choosing this path; for state-changing work follow [Make Operations Idempotent](../../superstack/references/principles/make-operations-idempotent.md) and apply only missing effects. Do not replay an uncertain write or repeat a denied action. A second failure or unavailable safe recovery leaves a gap. Reconcile every required slice; a gap is not a pass.
- Apply the predeclared race rule to eligible evidence, not launch IDs or unchecked claims. For first pass, if the host only returns a final collection and you cannot establish the relevant order, don't claim a timed winner. Apply the stated tie and missing-output rules; report a tie, no valid candidate or inconclusive comparison when warranted. A losing candidate's issue is not a defect in the selected candidate or the product.
- The parent resolves conflicts on the current input, integrates only if authorized, and runs the narrow final check at the real consumer when needed. A candidate or worker report doesn't replace that check or a required independent review.

## 4. Report

Return one in-chat report: outcome; a compact table by slice or race group with status and evidence; one line per material issue; gaps and dropouts; and each race's rule and outcome. Separate worker findings from what the parent verified. Name any required check that did not run and why. Do not paste raw worker outputs. Stop at the report or authorized artifact; do not adopt a winner, commit, publish, or start another workflow unless separately in scope.

## Examples

**Partition:** “Check each package against the same manifest rule and give me one report.” Send one worker per independently reviewable package, with the same manifest rule and input revision. If eleven workers check their assigned packages and the twelfth returns a result from an older revision, report eleven verified slices and one gap until the stale slice is rechecked.

**Mixed:** “Check the three independent inventory sections, and have two workers independently propose a title for the same supplied note. Pick the best title by accuracy, then brevity; report everything together.” Send three check slices and two comparable candidate briefs in one batch. Score the title candidates by the agreed comparison rule without treating them as two inventory slices. Do not turn one lookup, serial edits to one file, or a requested resumable graph into a batch.

Source and license: [Superstack attribution](../../superstack/ATTRIBUTION.md).
