---
name: audit-agent-guidance
description: "Classify agent-facing prose, replace enforceable claims with real checks, and use blinded ablation to justify judgment guidance."
disable-model-invocation: true
---

# Audit agent guidance

Audit only the requested scope, or the repository if unspecified. Return findings unless changes are authorized.

## 1. Inventory and classify each claim

Check active root rules, skills, harness instructions and agent-facing specifications. Separate code restatements, mechanically enforceable rules and judgment. For multi-file edits record per-file and total bytes before and after.

## 2. Enforce before deleting

Apply [Enforce recurring rules](../superstack/references/principles/enforce-recurring-rules.md) at the entry point or in CI. Remove a duplicate only after proving the same obligation is enforced. Name the replacement in new diagnostics. Never weaken safety, permissions, security or operational requirements in an experiment.

Move specialized judgment out of always-on context only if it still arrives in time. Don't shrink one file by inflating another. Stop after straightforward cleanup if no judgment remains or one short file already has only necessary rules.

## 3. Ablate surviving judgment when warranted and authorized

For a fixed ablation use [blinded evaluation](../compare-approaches/SKILL.md#blinded-evaluation). Pick one or two representative tasks, preferably past failures. Freeze the pruning rule and objective probes. Run three isolated replicates each with current guidance, domain-only guidance and minimal root without skills. Keep mandatory protections in all arms. Check actual reads and leakage, then grade masked diffs and artifacts with probes and an independent cross-vendor judge.

For authorized iterative prompt reduction use [Agent evals](../agent-evals/SKILL.md#choose-one-path) instead. A Ratchet verdict does not establish independent review or replace a requested ablation. Never launch trials for a cleanup-only request.

## 4. Deliver and prune by the rule

Report removals, surviving owners, checks and gaps. For ablations include medians, spread, pass rates, byte deltas, unopened guidance, leaks and where instructions helped or hurt. Apply the frozen rule only to valid evidence. Report missing arms or judges rather than inferring a win.
