# pstack procedures in Superkit

Source: [backnotprop/pstack at `c3fd8951`](https://github.com/backnotprop/pstack/tree/c3fd8951cf011a176f0885005688110bc66e4f8d/skills). Superkit exposes 38 workflow skills while Superstack is active. Its 24 decision principles are reference documents. The host supplies full bodies for recognized decisions. Use this catalog when the host has not supplied a matching body. OMP discovers `SKILL.md` entrypoints; a reference path is not a command. See [provenance](../ATTRIBUTION.md#standalone-pstack-catalog) and [host differences](../ATTRIBUTION.md#authority-and-host-differences).

## Superkit entry points

The upstream `poteto-mode`, `poteto-help`, and `setup-pstack` are not separately shipped. Use [Superstack](../SKILL.md) as the workflow entry point, this catalog for help choosing a skill, and the native OMP model and agent controls for setup.

## Standalone ports of pstack playbooks

- [`refactor`](../../refactor/SKILL.md) — Refactoring
- [`skill-authoring`](../../skill-authoring/SKILL.md) — Authoring a skill
- [`trace-forensics`](../../trace-forensics/SKILL.md) — Trace forensics
- [`perf-issue`](../../perf-issue/SKILL.md) — Perf issue: trace one slowdown and verify a requested fix.
- [`hillclimb`](../../hillclimb/SKILL.md) — Hillclimb: improve one metric with a frozen harness and logged attempts.
- [`compare-approaches`](../../compare-approaches/SKILL.md) — Prototype and Eval: compare alternatives or run a blinded evaluation.
- [`verify-pull-requests`](../../verify-pull-requests/SKILL.md) — Babysit and Shipping: inspect review claims and verify current PR dependencies.

## Workflow

- [`solve-open-ended-tasks`](../../solve-open-ended-tasks/SKILL.md) ← pstack `figure-it-out`
- [`arena`](../../arena/SKILL.md) — cross-judge and synthesize independent candidates, including for large or contested designs and wide impact reviews.
- [`run-parallel-work-batch`](../../run-parallel-work-batch/SKILL.md) ← pstack `swarm`
- [`cross-review-code-changes`](../../cross-review-code-changes/SKILL.md) ← pstack `interrogate`
- [`log-work-decisions`](../../log-work-decisions/SKILL.md) ← pstack `show-me-your-work`

## Explanation and writing

- [`explain-how-code-works`](../../explain-how-code-works/SKILL.md) ← pstack `how`
- [`explain-design-rationale`](../../explain-design-rationale/SKILL.md) ← pstack `why`
- [`teach-system-concepts`](../../teach-system-concepts/SKILL.md) ← pstack `teach`
- [`restate-user-intent`](../../restate-user-intent/SKILL.md) ← pstack `in-your-own-words`
- [`improve-task-prompt`](../../improve-task-prompt/SKILL.md) ← pstack `sharpen`
- [`reframe-with-domain-terms`](../../reframe-with-domain-terms/SKILL.md) ← pstack `reframe`
- [`explain-last-reply-simply`](../../explain-last-reply-simply/SKILL.md) ← pstack `bro`
- [`recap-current-session`](../../recap-current-session/SKILL.md) ← pstack `ketchup`
- [`recap-session-video`](../../recap-session-video/SKILL.md) ← pstack `ketchup-video`
- [`recall`](../../recall/SKILL.md) — reconstruct prior work and check what still holds.
- [`technical-writing`](../../technical-writing/SKILL.md)
- [`unslop`](../../unslop/SKILL.md) — remove AI patterns from prose without changing its meaning or intended tone.

## Design and implementation

- [`design-code-architecture`](../../design-code-architecture/SKILL.md) ← pstack `architect`
- [`build-bot-webhook-ui`](../../build-bot-webhook-ui/SKILL.md) ← pstack `make-bot-ui`
- [`test-first-bug-fix`](../../test-first-bug-fix/SKILL.md) ← pstack `tdd`
- [`remove-redundant-code-comments`](../../remove-redundant-code-comments/SKILL.md) ← pstack `no-comments`
- [`assess-change-impact`](../../assess-change-impact/SKILL.md) ← pstack `blast-radius`

The original `typescript-best-practices` now lives in [Programming's TypeScript rules](../../programming/references/typescript/README.md) and [modeling examples](../../programming/references/typescript/data-modeling.md). The original `benchmark-checklist` lives in [Debugging's measurement checklist](../../debugging/references/methodology/benchmark-checklist.md). Both are shared references; their owning skills remain usable without Superstack.

## Verification

- [`create-verification-skill`](../../create-verification-skill/SKILL.md)
- [`maintain-verification-skill`](../../maintain-verification-skill/SKILL.md)
- [`create-formal-verification-skill`](../../create-formal-verification-skill/SKILL.md)
- [`maintain-formal-verification-skill`](../../maintain-formal-verification-skill/SKILL.md)
- [`check-and-diagram-formal-models`](../../check-and-diagram-formal-models/SKILL.md) ← pstack `statechart`

## Skill and guidance maintenance

- [`create-personal-workflow-skill`](../../create-personal-workflow-skill/SKILL.md) ← pstack `automate-me`
- [`review-session-for-skill-improvements`](../../review-session-for-skill-improvements/SKILL.md) ← pstack `reflect`: proposed skill edits, not memory writes. Use Superkit's separate [`reflection`](../../reflection/SKILL.md) for explicit Mnemopi memory work.
- [`correct`](../../correct/SKILL.md) — prevent a recurring mistake with a check at its source.
- [`audit-agent-guidance`](../../audit-agent-guidance/SKILL.md) ← pstack `no-prose`

## Decision principles

These documents are gated with Superstack and do not appear as slash commands. Read a matching reference in full with `skill://superstack/references/principles/<name>.md`; an already delivered full body counts for an unchanged decision. The source ID is `principle-<name>` unless an original ID is shown.

| Reference | Apply when |
|---|---|
| [attack-the-premise](principles/attack-the-premise.md) | Different fixes relying on one premise fail the same check. |
| [validate-system-boundaries](principles/validate-system-boundaries.md) ← `principle-boundary-discipline` | Validating external input or designing an adapter boundary. |
| [build-rerunnable-tools](principles/build-rerunnable-tools.md) ← `principle-build-the-lever` | Nontrivial work benefits from a reusable transformation or check. |
| [enforce-recurring-rules](principles/enforce-recurring-rules.md) ← `principle-encode-lessons-in-structure` | Repeated prose can become a check at the actual owner. |
| [exhaust-the-design-space](principles/exhaust-the-design-space.md) | A novel interaction or architecture needs competing prototypes. |
| [experience-first](principles/experience-first.md) | User experience and implementation convenience pull apart. |
| [justify-measurements](principles/justify-measurements.md) ← `principle-explain-the-number` | Measuring, reporting or acting on a performance or eval result. |
| [fix-root-causes](principles/fix-root-causes.md) | Choosing the owner and mechanism of a defect fix. |
| [design-core-structure-first](principles/design-core-structure-first.md) ← `principle-foundational-thinking` | Choosing core types, data structures or shared state before logic. |
| [guard-the-context-window](principles/guard-the-context-window.md) | Bulk output or delegation threatens useful working context. |
| [prefer-smallest-complete-change](principles/prefer-smallest-complete-change.md) ← `principle-laziness-protocol` | Sizing a change or considering a new abstraction. |
| [make-operations-idempotent](principles/make-operations-idempotent.md) | Designing a write that may be retried, replayed or resumed. |
| [migrate-callers-then-delete-legacy-apis](principles/migrate-callers-then-delete-legacy-apis.md) | Replacing an internal API with known consumers. |
| [minimize-reader-load](principles/minimize-reader-load.md) | Reducing hidden state, indirection or tracing burden. |
| [model-the-domain](principles/model-the-domain.md) | Stateful logic repeats conditions or shape assumptions. |
| [use-reversible-defaults](principles/use-reversible-defaults.md) ← `principle-never-block-on-the-human` | An authorized reversible choice needs a practical default. |
| [converge-on-verified-target](principles/converge-on-verified-target.md) ← `principle-outcome-oriented-execution` | A migration risks stopping at an intermediate architecture. |
| [verify-at-real-consumer](principles/verify-at-real-consumer.md) ← `principle-prove-it-works` | Choosing proof before declaring a requested outcome complete. |
| [redesign-from-first-principles](principles/redesign-from-first-principles.md) | Integrating a requirement that changes the existing design. |
| [separate-before-serializing-shared-state](principles/separate-before-serializing-shared-state.md) | Concurrent actors may write the same target. |
| [sequence-verifiable-units](principles/sequence-verifiable-units.md) | Ordering a migration, sweep or dependent delivery units. |
| [subtract-before-you-add](principles/subtract-before-you-add.md) | Selecting a code, test or behavior-bearing configuration change. |
| [test-behavior-not-implementation](principles/test-behavior-not-implementation.md) | Adding, changing or retaining a test. |
| [type-system-discipline](principles/type-system-discipline.md) | Choosing domain types or function signatures. |

The shared [formal-check technique](formal-check.md) remains a reference for formal verification workflows. It does not duplicate their creation, maintenance or model-report entrypoints.
