---
name: refactor
description: "Refactor focused-to-medium changes without changing behavior: pin the contract, simplify the structure, migrate callers, and prove equivalence."
disable-model-invocation: true
---

# Refactoring

Change structure without changing behavior. Deliver the pinned refactor before separately addressing any bugs or missing features it reveals.

Name intentional redesigns as features and use [programming](../programming/SKILL.md). Route large or cross-cutting refactors to [Solve open-ended tasks](../solve-open-ended-tasks/SKILL.md).

1. **Pin behavior.** Trace the subsystem. Before restructuring, capture current behavior with a characterization test, snapshot or equivalence harness. Add one if missing. Types and lint don't suffice.
2. **Identify missing structure.** Apply [Model the domain](../superstack/references/principles/model-the-domain.md). Leave clear local code alone. Remove branches or invalid states rather than adding indirection.
3. **Define the target.** Describe the modules, types and call graph you'd build today. Apply [Design core structure first](../superstack/references/principles/design-core-structure-first.md) and [Redesign from first principles](../superstack/references/principles/redesign-from-first-principles.md). Settle cross-function changes with [Design code architecture](../design-code-architecture/SKILL.md) before moving code.
4. **[Subtract before you add](../superstack/references/principles/subtract-before-you-add.md).** Collapse one-caller wrappers and remove dead code, redundant validators and orphan references first. Make the [smallest complete change](../superstack/references/principles/prefer-smallest-complete-change.md) to reach the target. Revert speculative cleanup.
5. **Move in small steps.** Keep the pin green after each. For internal APIs, [migrate every caller and delete the old API in the same change](../superstack/references/principles/migrate-callers-then-delete-legacy-apis.md). Check strings, prose and back-references for missed renames. Give native workers exact files, names and behavior to preserve for mechanical edits.
6. **[Verify at the real consumer](../superstack/references/principles/verify-at-real-consumer.md).** Prove equivalence on the artifact, not by compilation. For larger changes compare outputs, replay a baseline recording or exercise the same smoke path on both versions in matching conditions.
7. **[Minimize reader load](../superstack/references/principles/minimize-reader-load.md).** Revert if nothing is easier to understand.
8. **[Sequence verifiable units](../superstack/references/principles/sequence-verifiable-units.md).** Deliver small units in order: subtraction, reshape, cleanup. Verify each before the next. When authorized, rebase into those commits and apply [pull request verification](../verify-pull-requests/SKILL.md) in order before publication.

**Reply:** What structure changed, which pin held, what proved equivalence, what became easier to understand, what shipped, and what was reverted. No new behavior.

[Source and MIT notice](../superstack/ATTRIBUTION.md#standalone-pstack-catalog).
