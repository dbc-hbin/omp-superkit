---
name: cross-review-code-changes
description: "Challenge a change or design with independent adversarial probes and report only findings reproduced against the intended behavior."
disable-model-invocation: true
---

# Cross-review code changes and designs

Report only reproduced violations. Apply the [counterexample standard](../review-work/references/change-risk.md#counterexamples-challenge-the-claim). Leave the code unchanged.

1. **Frame.** Review the named target or the diff from the merge base with the repository's base branch through the working tree. Read the request and relevant commits or PR description. [Restate the user's intent](skill://restate-user-intent), name a disproof and clarify verdict-changing ambiguity before grading.
2. **Fan out.** When permitted, use the [native dispatch procedure](../run-parallel-work-batch/references/native-dispatch.md#2-fan-out) for one independent batch. Aim for three reviewers, with at least two per panel. Use compatible live roles and models, diverse where permitted. Never replace a required reviewer. If probes or two independent reviewers are unavailable, report reduced coverage instead of simulating a panel. Share the same intent, scope, exact baseline including scoped uncommitted changes, and probe permissions. Isolate writable checkouts and keep reproductions outside the product tree.

   Ask each reviewer to break the claim on real code. Require a title, exact command or steps, actual output and expected output derived from intent. For designs or plans, run a representative prototype or probe the current tree and label what it proves. Omit unproved issues, even if none remain.

3. **Verify.** Rerun each reproduction on that baseline. Drop style, speculation, nonreproducible claims and unrelated setup failures. An empty report does not prove safety.
4. **[Triage](../review-work/references/triage-findings.md)** every verified cause. Keep each in Findings with its disposition, even when no fix is warranted.

Return **Intent**, **Findings** (title, entry point and baseline, exact repro, expected and observed behavior, why it violates intent, and which reviewers found it), and **Dropped** (per-reviewer counts and reasons). Say **no verified findings** when none survive. Name unavailable reviewers and any untested or blocked paths.
