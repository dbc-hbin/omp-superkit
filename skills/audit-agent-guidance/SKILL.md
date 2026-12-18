---
name: audit-agent-guidance
description: "Classify agent-facing prose, replace enforceable claims with real checks, and use blinded ablation to justify judgment guidance."
disable-model-invocation: true
---

# Audit agent guidance

Use this to audit agent-facing instructions in the requested files, or the repository when no narrower scope is named. An audit returns findings. Apply changes when requested.

## 1. Inventory and classify each claim

Include the in-scope `AGENTS.md` or equivalent root instructions, active harness rules and skills, and architecture or specification documents that agents read. Classify each claim as restating code or types, mechanically enforceable, or requiring judgment. For multi-file edits, record per-file and total bytes before and after.

## 2. Enforce before deleting

Apply [Enforce recurring rules](../superstack/references/principles/enforce-recurring-rules.md) at the actual entry point or through a CI-equivalent check. Drop redundant claims only when existing code, a type, a package script, a compiler, or lint demonstrably covers the same obligation. For new lints, name the replacement in the diagnostic. Never delete an operational, risk, or security rule based on a proposed but unverified check.

Keep the always-on root concise. Put task-specific judgment in an on-demand skill or path-scoped rule only if it still reaches the relevant agent in time. Do not move prose into always-on context merely to shrink another file or use an experiment to weaken required safety, security, or project rules. If nothing survives, or you audited one short file and only concise essential guardrails remain, stop after cleanup. Give a short result without ablation or byte-count ceremony.

## 3. Ablate surviving judgment when warranted and authorized

Use [blinded evaluation](../compare-approaches/SKILL.md#blinded-evaluation) for the comparison. Select one or two representative tasks with objective rubrics and automated probes. Prefer requests the agent mishandled in past sessions. Pre-register the prune rule, then run three fresh isolated replicates per condition: current guidance, domain-only guidance, and minimal root guidance without skills. Grade blinded diffs and built artifacts with the probes and an independent judge from a different vendor. Counterbalance presentation order. Check each run for actual file reads and leaks across Git history, sibling branches and other runs. If the request ends at cleanup, point to this comparison only for surviving judgment claims. If an arm or independent judgment is unavailable, report the missing evidence.

## 4. Deliver and prune by the rule

If ablation ran, show each condition's median, replicate spread, probe pass rate, and byte delta. List the documents and skills never opened, each leak or blinding defect, and where extra text helped or hurt. Apply the predefined prune rule to valid results without making exceptions after seeing the scores. Route recurring mechanical failures to tests, types, or lints rather than new prose. Return findings and proposed changes for an audit-only request; otherwise name what was removed, the surviving owner or executable check, and the verification actually run.
