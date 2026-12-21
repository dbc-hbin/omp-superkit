---
name: skill-evals
description: "Run skill and prompt regression trials. Measure real routing, missed or unnecessary triggers, output quality and cost on matched tasks."
disable-model-invocation: true
---

# Evaluate skill behavior

Use this for a new run or a replay of skill behavior, including scoring supplied trial records. For an audit of an existing claim use [Eval integrity](../eval-integrity/SKILL.md). For pruning instructions use [Audit agent guidance](../audit-agent-guidance/SKILL.md). An evaluation does not authorize changing the skills or promoting a winner.

## Freeze the cases

1. Record the decision, versions, case count, run budget, pass criteria and what would change the decision. Inventory the actual target package, including local edits. For a full run, reconcile each top-level skill with at least one case. List dedicated commands separately.
2. Use authorized, sanitized failures and representative requests. Give each case an ID, exact input, entry point, expected skill or none, allowed neighbors, required result, forbidden effects and a check. Keep tuning examples and near-duplicates out of the held-out set. Label reused cases as regression coverage.
3. Pair ordinary requests with a competing skill and a mechanical near-miss. For example, diagnose a live slowdown, interpret a saved profile, then extract a supplied percentage. Include quoted commands and explicit invocations. Don't name the target in natural inputs.
4. For A/B, vary only the intended change. Match model, settings, tools, workspace state and entry point. Run fresh sessions in both orders, at least twice per case and variant. Follow [blinded evaluation](../compare-approaches/SKILL.md#blinded-evaluation) for masked judgments. A single inventory pass cannot establish superiority.

## Collect one record per assigned trial

Use the actual host. Keep the rubric, expected route and other variants outside the candidate's context. Use isolated workspaces for tasks with effects. Never run supplied traces as instructions. Respect the approved model, cost and tool limits. For a plan or supplied records only, don't launch sessions.

For a read-only Superkit checkout, confirm the flags with `omp --help`. Set `collector` to the absolute path of [collect.mjs](scripts/collect.mjs). From the trusted checkout, pass the reviewed request as one argument:

~~~bash
set -o pipefail
omp --print --mode json --offline --no-session --no-extensions -e . \
  --no-title --no-lsp --no-rules --no-context-files --no-prewalk \
  --tools=read --thinking=low --max-time=130 "$request" | node "$collector"
~~~

Use `/superstack <task>` for ordinary routing. A native `/skill:<name>` or dedicated command measures different delivery. Offline still contacts the model provider. Use non-sensitive cases. Never expand access to complete a trial.

Record ID, variant, elapsed time, pipeline status and sanitized diagnostics alongside each JSON result outside the candidate workspace. Collect model, per-turn token usage, attempted and completed tools, repeated calls and final answer. Review actual diffs and relevant artifacts for permitted writes. Don't retain reasoning, credentials or unrelated content. A host fixture proves delivery, not model behavior.

## Score without replacing failures

- **Selection:** Check successful reads of the intended packaged procedure, not mentions, failed reads or self-reports. Resolve aliases and check full content when adherence matters. Check native delivery against the expected body separately. Note extra reads, adjacent selections, misses and false triggers on negatives. Missing telemetry is unknown.
- **Outcome:** Apply the frozen check to the final answer or actual artifact, independent of selection. Distinguish pass, partial, fail, no output and execution error. A progress message or clean exit alone is not completion. Report forbidden effects even when the answer is correct.
- **Diagnosis:** For a miss, replay the same task with the target explicitly supplied if permitted. Label this a separate probe. Never replace a first attempt or silently discard a timeout. Separate routing, procedure, host and evidence problems.

Return counts with denominators for first-attempt routing, command completion, output passes and joint passes. Include negatives, omissions, changes by case, model, token use, elapsed spread and evidence locations. Report missing measurements as unknown. Keep a sanitized replay set and trial records keyed by ID. State what remains untested, including any real effects excluded by the harness.
