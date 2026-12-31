---
name: agent-evals
description: "Evaluate agent behavior, skill selection and task outcomes, or tune an LLM workflow. Score supplied runs without starting new ones."
disable-model-invocation: true
---

# Agent evals

An evaluation does not authorize tuning or applying changes. For supplied records, score only. For plans, describe the experiment without initializing it. For validity claims use [Eval integrity](../eval-integrity/SKILL.md).

## Choose one path

- **Regression or fixed A/B:** use the cases and scoring below. For blinded comparisons apply [masking and judging](../compare-approaches/SKILL.md#blinded-evaluation). Do not start a tuning loop.
- **Authorized iterative tuning:** use the [Hillclimb loop](../hillclimb/SKILL.md#set-the-target-and-freeze-the-harness) with the trials below. Freeze the grader, baseline, regression limits and stopping rule. Separate development cases from held-out cases before editing. Tune on development failures only. Keep a candidate only if its held-out gain exceeds noise and all required checks pass. Otherwise revert just that change. Stop at the agreed limit or a plateau.
- **Explicit Ratchet request:** only when the user asks to run Ratchet, use it instead of the Hillclimb loop. If Eval offers `ratchet(flow)`, follow `help://eval/ratchet` for input, grader and plan approvals, the frozen split, runner, verdicts and history. If unavailable or approval is missing, denied or stale, stop that path. Never change host settings or bypass an approval.

## Exercise the real entry point

For prompt reduction, minimize measured input tokens or cost while holding completion and quality. For Superstack, replay natural tasks through `/superstack`, not the full native skill. Track first-choice accuracy, joint route-and-answer success, false triggers and extra reads. Guard these when cutting cost. Report injected bytes separately from tokens. Use explicit commands and mechanical no-tool tasks as controls.

Freeze the decision rule and budget. Give each case an ID, input, entry, expected route or none, allowed neighbors, required outcome, forbidden effects and independent check. Pair sanitized past misses with adjacent tasks, mechanical controls and quoted commands. Keep near-duplicates out of holdout. For a full inventory reconcile every packaged skill, separating direct commands from natural routing.

Match workspace, model, tools and settings. Isolate each trial from answers, other runs and shared writes. For A/B run both orders with at least two fresh trials per case and arm. A single pass proves no advantage. Keep model access separate from grading and use only authorized tools.

For a trusted Superkit checkout, check local flags and use a non-sensitive request. Offline still contacts the provider. This example loads the checkout with the host's normal tool selection:

~~~bash
set -o pipefail
omp --print --mode json --offline --no-session --no-extensions -e . \
  --no-title --max-time=130 "$request" | node skills/agent-evals/scripts/collect.mjs
~~~

[The collector](scripts/collect.mjs) summarizes one stream, not a sandbox. Enforce allowed effects separately. For default-cost claims verify the provider-visible tools, model effort and context against the installed session. Restricting tools can expand MCP schemas. Pair nested Eval reads by tool call ID and result when available. An Eval call alone does not prove a read. Keep only authorized, sanitized development evidence. Never retain held-out transcripts, reasoning or secrets.

## Score without replacing failures

- **Selection:** verify successful reads of the intended package or native body delivery, not self-report. Probe `/skill:<name>` separately from `/superstack <task>`. Check aliases, full loading, misses, extra reads and false triggers. Missing telemetry is unknown.
- **Outcome:** check the final answer, tool effects and actual artifacts independently. Distinguish pass, partial, fail, no output and execution error. Progress or exit zero alone is not success. Report forbidden effects.
- **Diagnosis:** label direct replays separately. Never replace an initial miss, drop a timeout or count an infrastructure fault as a scored answer.

If asked to uncover new failure patterns in supplied runs, briefly note each failed run’s first observable failure without sensitive details before defining categories. Then group similar failures and prioritize the groups by frequency and impact.

Report first-attempt route, command, outcome and joint counts with denominators. Include negatives, omissions, per-case differences, served model, token usage, elapsed spread and evidence locations. Keep sanitized regression inputs and results by ID outside the candidate workspace. Mark unknowns and untested effects.
