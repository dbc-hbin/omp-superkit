---
name: agent-evals
description: "Evaluate agent behavior, skill selection and task outcomes, or tune an LLM workflow with Ratchet. Score supplied runs without starting new ones."
disable-model-invocation: true
---

# Agent evals

An evaluation does not authorize tuning or applying changes. For supplied records, score only. For plans, describe the experiment without initializing it. For validity claims use [Eval integrity](../eval-integrity/SKILL.md).

## Choose one path

- **Regression or fixed A/B:** use the cases and scoring below. For blinded comparisons apply [masking and judging](../compare-approaches/SKILL.md#blinded-evaluation). Do not start a tuning loop.
- **Authorized LLM optimization:** when Eval offers `ratchet(flow)`, read `help://eval/ratchet`. Follow its input, grader and plan approvals, frozen split, runner contract and stopping rule. Apply the held-out gate's keep/revert/rerun verdict and use its history instead of a second ledger. Preserve the caller's target, safety and permissions.
- On hosts without Ratchet, use matched trials below. For iterative work use the [manual loop](../hillclimb/SKILL.md#set-the-target-and-freeze-the-harness) and report missing native guarantees. If Ratchet itself is required or approval is missing, denied or stale, stop that path. Never simulate approval or substitute a manual run for it.

## Exercise the real entry point

For prompt reduction, minimize measured input tokens or cost while holding completion and quality. For Superstack, replay natural tasks through `/superstack`, not the full native skill. Track first-choice accuracy, joint route-and-answer success, false triggers and extra reads. Guard these when cutting cost. Report injected bytes separately from tokens. Use explicit commands and mechanical no-tool tasks as controls.

Freeze the decision rule and budget. Give each case an ID, input, entry, expected route or none, allowed neighbors, required outcome, forbidden effects and independent check. Pair sanitized past misses with adjacent tasks, mechanical controls and quoted commands. Keep near-duplicates out of holdout. For a full inventory reconcile every packaged skill, separating direct commands from natural routing.

Match workspace, model, tools and settings. Isolate each trial from answers, other runs and shared writes. For A/B run both orders with at least two fresh trials per case and arm. A single pass proves no advantage. Keep model access separate from grading and use only authorized tools.

For a trusted Superkit checkout, check local flags and set `collector` to [collect.mjs](scripts/collect.mjs). Use a non-sensitive request: offline still contacts the provider.

~~~bash
set -o pipefail
omp --print --mode json --offline --no-session --no-extensions -e . \
  --no-title --no-lsp --no-rules --no-context-files --no-prewalk \
  --tools=read --thinking=low --max-time=130 "$request" | node "$collector"
~~~

Use `/superstack <task>` for natural routing. Native `/skill:<name>` delivery is a separate probe. This read-only collector summarizes one OMP stream, not a Ratchet runner. Reuse the real runner and grader; add case/rep, timing, grades and errors per the host contract. Keep only permitted, sanitized train traces. Never retain test traces, reasoning or secrets.

## Score without replacing failures

- **Selection:** verify successful reads of the intended package or native body delivery, not self-report. Check aliases, full loading, misses, extra reads and false triggers. Missing telemetry is unknown.
- **Outcome:** check the final answer, tool effects and actual artifacts independently. Distinguish pass, partial, fail, no output and execution error. Progress or exit zero alone is not success. Report forbidden effects.
- **Diagnosis:** label direct replays separately. Never replace an initial miss, drop a timeout or count an infrastructure fault as a scored answer.

Report first-attempt route, command, outcome and joint counts with denominators. Include negatives, omissions, per-case differences, served model, token usage, elapsed spread and evidence locations. Keep sanitized regression inputs and results by ID outside the candidate workspace. Mark unknowns and untested effects.
