---
name: super-plan
description: "A decision-complete plan through OMP's native planning flow. Explicit planning only; no implementation."
disable-model-invocation: true
argument-hint: "<planning-request>"
---

# SUPER Plan

Produce one grounded, decision-complete plan. In the TUI, `/super-plan` and its bare form enter OMP plan mode before submitting the request. Direct `/skill:super-plan` runs the skill in the current mode. When plan mode is active, follow its read-only guard, artifact format and approval UI. Otherwise return the plan as text under the existing host permissions.

## Plan

1. Establish the requested outcome, affected consumer, scope and observable acceptance. Inspect the code and primary evidence before choosing an approach. Resolve ordinary technical questions yourself; ask only for material owner decisions.
2. Divide the work into meaningful phases. For each phase name the changed files or shared state, dependencies and their reasons, deliverable, and exact verification with expected evidence. Group independent work together and perform shared setup once.
3. Record decisions and assumptions so the executor needs no interview context. A proposed retry, timeout, lock or cap needs a diagnosed cause and a defined scope; otherwise plan diagnosis first.
4. Check coverage from every requirement to a delivering phase and observable proof. Preserve explicit review requirements: an independent review needs an actual independent assessment of the current plan, with findings and disposition. Do not replace requested review with self-approval.
5. Stop at the plan for a plan-only request. Planning, review, and a planning question do not authorize implementation.

Use the selected Superstack procedure and principles when that mode is active. Native dispatch, tools, permissions and worker limits remain authoritative.

## Submit and hand off

In native plan mode, the lead owns the canonical `local://<slug>-plan.md`; children return findings without writing artifacts. Follow the live host's required sections and [native submission contract](../super/references/omp-contract.md#native-plan-submission). Submit the actual slug through `propose`; its approval UI is the sole native execution gate. Do not create a second draft, scaffold, approval ledger or `doc/plans/` copy.

Without native plan mode, deliver the plan in the reply or the document explicitly requested by the user. Include the actual plan identity, remaining decisions, review result and next authorized action. An enclosing execution request may already authorize this planning prerequisite; do not add a generic approval question. A native approval gate still applies when active.

Execution uses the approved plan and OMP's existing progress state. `/super-run <plan>` is a convenience entry to that flow, not a second scheduler. Existing saved plans remain usable without rewriting their format.
