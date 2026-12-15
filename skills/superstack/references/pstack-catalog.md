# pstack procedures in Superkit

Use [Superstack](../SKILL.md) to choose a workflow. This index maps [pstack `c3fd8951`](https://github.com/backnotprop/pstack/tree/c3fd8951cf011a176f0885005688110bc66e4f8d/skills) to OMP. See [provenance](../ATTRIBUTION.md#standalone-pstack-catalog) and [host differences](../ATTRIBUTION.md#authority-and-host-differences). Original names follow the links when they differ.

## Superkit entry points

`poteto-mode` and `poteto-help` map to Superstack and this index. OMP settings replace `setup-pstack`.

## Standalone ports of pstack playbooks

- [`refactor`](../../refactor/SKILL.md)
- [`skill-authoring`](../../skill-authoring/SKILL.md)
- [`trace-forensics`](../../trace-forensics/SKILL.md)
- [`perf-issue`](../../perf-issue/SKILL.md)
- [`hillclimb`](../../hillclimb/SKILL.md)
- [`compare-approaches`](../../compare-approaches/SKILL.md)
- [`verify-pull-requests`](../../verify-pull-requests/SKILL.md)

## Workflow

- [`solve-open-ended-tasks`](../../solve-open-ended-tasks/SKILL.md) ← `figure-it-out`
- [`arena`](../../arena/SKILL.md)
- [`run-parallel-work-batch`](../../run-parallel-work-batch/SKILL.md) ← `swarm`
- [`cross-review-code-changes`](../../cross-review-code-changes/SKILL.md) ← `interrogate`
- [`log-work-decisions`](../../log-work-decisions/SKILL.md) ← `show-me-your-work`

## Explanation and writing

- [`explain-how-code-works`](../../explain-how-code-works/SKILL.md) ← `how`
- [`explain-design-rationale`](../../explain-design-rationale/SKILL.md) ← `why`
- [`teach-system-concepts`](../../teach-system-concepts/SKILL.md) ← `teach`
- [`restate-user-intent`](../../restate-user-intent/SKILL.md) ← `in-your-own-words`
- [`improve-task-prompt`](../../improve-task-prompt/SKILL.md) ← `sharpen`
- [`reframe-with-domain-terms`](../../reframe-with-domain-terms/SKILL.md) ← `reframe`
- [`explain-last-reply-simply`](../../explain-last-reply-simply/SKILL.md) ← `bro`
- [`recap-current-session`](../../recap-current-session/SKILL.md) ← `ketchup`
- [`recap-session-video`](../../recap-session-video/SKILL.md) ← `ketchup-video`
- [`reconstruct-prior-work`](../../reconstruct-prior-work/SKILL.md) ← `recall`
- [`technical-writing`](../../technical-writing/SKILL.md)
- [`unslop`](../../unslop/SKILL.md)

## Design and implementation

- [`design-code-architecture`](../../design-code-architecture/SKILL.md) ← `architect`
- [`build-bot-webhook-ui`](../../build-bot-webhook-ui/SKILL.md) ← `make-bot-ui`
- [`test-first-bug-fix`](../../test-first-bug-fix/SKILL.md) ← `tdd`
- [`remove-redundant-code-comments`](../../remove-redundant-code-comments/SKILL.md) ← `no-comments`
- [`assess-change-impact`](../../assess-change-impact/SKILL.md) ← `blast-radius`

[`typescript-best-practices`](../../programming/references/typescript/README.md) and [modeling examples](../../programming/references/typescript/data-modeling.md) live in Programming. [`benchmark-checklist`](../../debugging/references/methodology/benchmark-checklist.md) lives in Debugging.

## Verification

- [`create-verification-skill`](../../create-verification-skill/SKILL.md)
- [`maintain-verification-skill`](../../maintain-verification-skill/SKILL.md)
- [`create-formal-verification-skill`](../../create-formal-verification-skill/SKILL.md)
- [`maintain-formal-verification-skill`](../../maintain-formal-verification-skill/SKILL.md)
- [`check-and-diagram-formal-models`](../../check-and-diagram-formal-models/SKILL.md) ← `statechart`

## Skill and guidance maintenance

- [`create-personal-workflow-skill`](../../create-personal-workflow-skill/SKILL.md) ← `automate-me`
- [`review-session-for-skill-improvements`](../../review-session-for-skill-improvements/SKILL.md) ← `reflect`
- [`prevent-recurring-mistakes`](../../prevent-recurring-mistakes/SKILL.md) ← `correct`
- [`audit-agent-guidance`](../../audit-agent-guidance/SKILL.md) ← `no-prose`

## Decision principles
The [entry policy](../SKILL.md#decision-principles) lists when to read each file. Each source ID is `principle-<filename stem>` unless noted. These references are not commands.

- [attack-the-premise](principles/attack-the-premise.md)
- [validate-system-boundaries](principles/validate-system-boundaries.md) ← `principle-boundary-discipline`
- [build-rerunnable-tools](principles/build-rerunnable-tools.md) ← `principle-build-the-lever`
- [enforce-recurring-rules](principles/enforce-recurring-rules.md) ← `principle-encode-lessons-in-structure`
- [exhaust-the-design-space](principles/exhaust-the-design-space.md)
- [experience-first](principles/experience-first.md)
- [justify-measurements](principles/justify-measurements.md) ← `principle-explain-the-number`
- [fix-root-causes](principles/fix-root-causes.md)
- [design-core-structure-first](principles/design-core-structure-first.md) ← `principle-foundational-thinking`
- [guard-the-context-window](principles/guard-the-context-window.md)
- [prefer-smallest-complete-change](principles/prefer-smallest-complete-change.md) ← `principle-laziness-protocol`
- [make-operations-idempotent](principles/make-operations-idempotent.md)
- [migrate-callers-then-delete-legacy-apis](principles/migrate-callers-then-delete-legacy-apis.md)
- [minimize-reader-load](principles/minimize-reader-load.md)
- [model-the-domain](principles/model-the-domain.md)
- [use-reversible-defaults](principles/use-reversible-defaults.md) ← `principle-never-block-on-the-human`
- [converge-on-verified-target](principles/converge-on-verified-target.md) ← `principle-outcome-oriented-execution`
- [verify-at-real-consumer](principles/verify-at-real-consumer.md) ← `principle-prove-it-works`
- [redesign-from-first-principles](principles/redesign-from-first-principles.md)
- [separate-before-serializing-shared-state](principles/separate-before-serializing-shared-state.md)
- [sequence-verifiable-units](principles/sequence-verifiable-units.md)
- [subtract-before-you-add](principles/subtract-before-you-add.md)
- [test-behavior-not-implementation](principles/test-behavior-not-implementation.md)
- [type-system-discipline](principles/type-system-discipline.md)

[Formal verification technique](formal-check.md)
