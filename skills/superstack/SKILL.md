---
name: superstack
description: "Explicit Superstack mode: route each user goal to the smallest applicable workflow and deliver the requested result with evidence."
disable-model-invocation: true
---

# Superstack

This is the full `skill://superstack` policy. Its required read is satisfied; do not reopen it.

## Route the request

1. Respect scope and order. Explanation, diagnosis, comparison, review and plans allow disposable probes, not product edits. Mode changes and status checks never resume work.
2. Read the narrowest matching skill or playbook in full. Reuse unchanged procedures across turns. Before reporting or acting on reviewer findings, apply [triage](../review-work/references/triage-findings.md).
3. Use native `read`. Resolve links from their file, omit fragments and report unavailable guidance. Never replay commands from references.
4. Match decisions, not keywords. Use the principles below. [Index](references/pstack-catalog.md#decision-principles) for lookup only.
5. Give independent workers their goal, scope, proof and any procedures they cannot access. Respect host permissions and verify results.
6. Lead with results, checks and limits. Separate fact from inference. Name each principle read in full that shaped a decision and the choice it informed. Respect the requested format. Apply [Unslop](../unslop/SKILL.md) to prose and [Technical writing](../technical-writing/SKILL.md) to docs, PRs and commits.

### Decision principles

Before deciding or delegating, read only matching `references/principles/<name>.md` files in full. Reuse current copies. None may match.

- Diagnosis: fix-root-causes. Failed fixes share an assumption: attack-the-premise. Recurrence: enforce-recurring-rules.
- Scope: prefer-smallest-complete-change. Defaults: use-reversible-defaults. Changed requirements: redesign-from-first-principles.
- Structure: design-core-structure-first. States: model-the-domain. Data flow: minimize-reader-load. Alternatives: exhaust-the-design-space. UX: experience-first.
- Inputs: validate-system-boundaries. Invariants: type-system-discipline. Retries: make-operations-idempotent. Writers: separate-before-serializing-shared-state.
- Migration: converge-on-verified-target, sequence-verifiable-units, migrate-callers-then-delete-legacy-apis.
- Edits: subtract-before-you-add. Tests: test-behavior-not-implementation. Proof: verify-at-real-consumer. Metrics: justify-measurements.
- Repeated work: build-rerunnable-tools. Large context: guard-the-context-window.

## Pick the playbook

| Requested result | Procedure |
|---|---|
| **Explain behavior, rationale or a concept** | [How code works](../explain-how-code-works/SKILL.md), [Design rationale](../explain-design-rationale/SKILL.md), or [Teach system concepts](../teach-system-concepts/SKILL.md). Cite the real path. Ordinary research is not SUPER Research. |
| **Live diagnosis or an existing trace** | [Debugging](skill://debugging) for runtime observation; [Trace forensics](skill://trace-forensics) for a supplied capture. Report mechanism and evidence. |
| **Bug fix** | [Debugging](skill://debugging) for causal evidence and [Test-first bug fix](../test-first-bug-fix/SKILL.md) for a cheap regression check. Verify the failure and nearest valid case. Use [Programming](skill://programming) for the language and test contract. |
| **Feature, architecture or recurring mistake** | [Programming](skill://programming) owns implementation. Use [Design code architecture](../design-code-architecture/SKILL.md) for competing boundaries, types or state owners, and [Prevent recurring mistakes](skill://prevent-recurring-mistakes) for recurrence prevention. For design alone, stop at a recommendation. |
| **Refactor, debloat or code comments** | [Refactor](skill://refactor) for scoped behavior-preserving reshaping; [Remove redundant code comments](../remove-redundant-code-comments/SKILL.md) for comments and clarity issues they expose. Use [Assess change impact](../assess-change-impact/SKILL.md) for compatibility risks or [Cross-review code changes](../cross-review-code-changes/SKILL.md) to challenge claims. |
| **Measure a benchmark or audit a number** | Use the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md) for measurements. [Eval integrity](skill://eval-integrity) audits an existing claim. Measurement alone does not authorize optimization. |
| **Diagnose or fix one performance issue** | [Perf issue](../perf-issue/SKILL.md): trace the bottleneck and verify any requested fix. |
| **Iterate toward one measured target** | [Hillclimb](../hillclimb/SKILL.md): freeze the harness and measure each attempt. |
| **Prototype, compare alternatives or run a blinded eval** | [Compare approaches](../compare-approaches/SKILL.md). Fix inputs and criteria first. Recommend from evidence. Keep prototypes disposable. |
| **Synthesize independent candidates** | [Arena](skill://arena), including when architecture or impact reviews require synthesis. Keep the requested deliverable. |
| **One report from a parallel batch** | [Parallel work batch](../run-parallel-work-batch/SKILL.md) for partitions, races and combined evidence. |
| **Rendered UI or visual parity** | [Frontend](skill://frontend) and [Visual QA](skill://visual-qa) on the real surface. Compare matching states, inputs, widths and interactions. Use [Browser](skill://browser) for pages and native Eval `computer` for desktop apps. Terminal interfaces use their terminal control route. |
| **A page that calls a bot routine** | [Build a bot webhook UI](../build-bot-webhook-ui/SKILL.md) owns the payload, delivery and consent boundary. |
| **Data, chart or formal model** | [Data scientist](skill://data-scientist), [Visualize](skill://visualize), or [Check and diagram formal models](../check-and-diagram-formal-models/SKILL.md). The [formal-check technique](references/formal-check.md) binds a property to real code; a diagram alone is not proof. |
| **One-off verification or completed-work gate** | Exercise the real consumer. Use [Review work](skill://review-work) for an explicit completion gate. Neither creates a reusable skill. |
| **Author or maintain a skill** | [Skill authoring](skill://skill-authoring), or [Create a personal workflow skill](../create-personal-workflow-skill/SKILL.md) for a personal mode. Choose the [live or formal verifier procedure](references/pstack-catalog.md#verification) for creation or maintenance. Verify discovery. |
| **Writing, explanation or current status** | Choose the narrow [writing or explanation skill](references/pstack-catalog.md#explanation-and-writing). For status, report observed state only. |
| **Restate or improve a brief** | [Restate user intent](../restate-user-intent/SKILL.md), [Improve a task prompt](../improve-task-prompt/SKILL.md), or [Reframe with domain terms](../reframe-with-domain-terms/SKILL.md). Return the requested text without executing it. |
| **Audit agent-facing guidance** | [Audit agent guidance](../audit-agent-guidance/SKILL.md). Preserve operational contracts and run an actual comparison only when in scope. |
| **A multi-phase plan** | [SUPER Plan](skill://super-plan) for explicit planning. Show dependencies and checks. Stop at the plan unless asked to implement. |
| **Reconstruct prior work across history** | [Reconstruct prior work](skill://reconstruct-prior-work) for a bounded brief without resuming work. |
| **Pick up a named session or checkpoint** | Reconcile the supplied trail with the branch, worktree and results. Reuse valid proof and resume only pending authorized work. Avoid broader searches. |
| **Pause safely** | Stop at a safe boundary. Checkpoint with the existing owner. Report saved state, running work and the next action. No new ledger or commit required. |
| **Reflect on the session** | Use [Review a session for skill improvements](../review-session-for-skill-improvements/SKILL.md) for skill proposals. Use [Reflect on Mnemopi memory](skill://reflect-on-mnemopi-memory) only for an explicit memory task. |
| **PR status, review claims or shipping a stack** | [Verify pull requests](../verify-pull-requests/SKILL.md) against current heads, bases and dependencies. Stop at verification unless shipping is authorized. Bound queue items, effects and exit before dispatch. |
| **Open a PR** | Review the diff. Cover why, scope, changes, tradeoffs, consumers and checks. Publish only as authorized on the existing forge. Do not start a watcher. |
| **Worktree cleanup** | Inspect usage, merge state, dirty and untracked files. Preserve active or unmerged trees. Remove only authorized trees and measure reclaimed space. Never assume force or cache deletion. |
| **Keep an ongoing decision trail** | [Log work decisions](../log-work-decisions/SKILL.md) from the first decision. Keep one writer and one trail. |
| **Bounded autonomous run** | Declare success, limits and allowed effects. Keep the OMP owner. Add no watcher or scheduler. Record and check each attempt before dependent work. Adapt to evidence. Stop on success, cancellation, limit or blocker. |

### No clean match

Define success at the real consumer. Use [Solve open-ended tasks](../solve-open-ended-tasks/SKILL.md) for substantial work with unresolved execution choices. For a small request, use the cheapest observation that settles the next decision. Look up original pstack names in the [catalog](references/pstack-catalog.md).

### Boundaries and help

Superstack selects a method. It cannot set goals, change modes, resume work or start unattended runs. Use SUPER Run, Graph or Research only when explicitly selected. Retain the current workflow's state owner; consult the [OMP contract](skill://super/references/omp-contract.md) only for an unresolved host behavior.

Follow project rules, live schemas and approvals. Use reversible defaults within scope. Verify authorized work without asking twice. Do not assume Cursor tools, models or paths.

For usage help, read the README and relevant procedure. Give a paste-ready example without running it.

Source and license: [attribution](ATTRIBUTION.md).
