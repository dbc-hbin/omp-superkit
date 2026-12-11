# pstack procedures in Superkit

Source: [backnotprop/pstack at `c3fd8951`](https://github.com/backnotprop/pstack/tree/c3fd8951cf011a176f0885005688110bc66e4f8d/skills). Superkit exposes 38 workflow skills while Superstack is active. Its 24 decision principles are on-demand references, not commands. OMP discovers `SKILL.md` entrypoints. See [provenance](../ATTRIBUTION.md#standalone-pstack-catalog) and [host differences](../ATTRIBUTION.md#authority-and-host-differences).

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

Start with the choice you are authorized to make. Use the table to find procedures that bear on that choice, not to match words in the prompt or check off principles. Read only matches: none is fine, and different choices can call for different references. Read a match in full with `skill://superstack/references/principles/<name>.md` or its packaged file path. A full body already read or delivered counts for an unchanged decision; a table entry does not. The source ID is `principle-<name>` unless an original ID is shown.

“Check the CI failure” and “Investigate why CI failed” pose the same question: which step first failed, and which later failures were consequences? Read [fix-root-causes](principles/fix-root-causes.md) to trace the cause, not to authorize an edit. A later “Fix it and add a regression test” changes the decision: follow the pre-edit route, then use [test-behavior-not-implementation](principles/test-behavior-not-implementation.md) to choose what failure the test must catch.

| Reference | Read before deciding… |
|---|---|
| [attack-the-premise](principles/attack-the-premise.md) | What observation can disprove the assumption shared by different fixes that failed the same check. |
| [validate-system-boundaries](principles/validate-system-boundaries.md) ← `principle-boundary-discipline` | Where to validate and normalize external input so the core can rely on its invariants. |
| [build-rerunnable-tools](principles/build-rerunnable-tools.md) ← `principle-build-the-lever` | Whether a repeatable transform or check would replace enough nontrivial manual work to earn its cost. |
| [enforce-recurring-rules](principles/enforce-recurring-rules.md) ← `principle-encode-lessons-in-structure` | How to prevent a recurring violation at its owner, instead of repeating instructions. |
| [exhaust-the-design-space](principles/exhaust-the-design-space.md) | Which materially different designs to prototype and compare for an unsettled interaction or architecture. |
| [experience-first](principles/experience-first.md) | What the user should see or do when the better experience conflicts with implementation convenience. |
| [justify-measurements](principles/justify-measurements.md) ← `principle-explain-the-number` | Whether a performance or eval number represents comparable, successful work and supports the intended claim. |
| [fix-root-causes](principles/fix-root-causes.md) | Where behavior first went wrong rather than where the symptom appeared; if a fix is authorized, which owner to change. |
| [design-core-structure-first](principles/design-core-structure-first.md) ← `principle-foundational-thinking` | What data structures and state ownership the core needs before building logic on top. |
| [guard-the-context-window](principles/guard-the-context-window.md) | What to read, filter or delegate when bulk output would crowd out evidence needed for the next choice. |
| [prefer-smallest-complete-change](principles/prefer-smallest-complete-change.md) ← `principle-laziness-protocol` | How much change the complete outcome requires and whether an extra abstraction earns its place. |
| [make-operations-idempotent](principles/make-operations-idempotent.md) | How a retry, replay or resume recognizes the same logical operation without repeating its effect. |
| [migrate-callers-then-delete-legacy-apis](principles/migrate-callers-then-delete-legacy-apis.md) | How to move all known callers of a replaced internal API before removing its obsolete surface. |
| [minimize-reader-load](principles/minimize-reader-load.md) | How to make behavior readable without reconstructing hidden state or following unnecessary indirection. |
| [model-the-domain](principles/model-the-domain.md) | Which domain states and transitions should replace repeated conditions or shape assumptions in stateful logic. |
| [use-reversible-defaults](principles/use-reversible-defaults.md) ← `principle-never-block-on-the-human` | Which practical, reversible default lets authorized work proceed without guessing a consequential requirement. |
| [converge-on-verified-target](principles/converge-on-verified-target.md) ← `principle-outcome-oriented-execution` | What observable target ends a migration and whether an intermediate result actually reaches it. |
| [verify-at-real-consumer](principles/verify-at-real-consumer.md) ← `principle-prove-it-works` | Which real caller or user-facing path can prove the outcome instead of relying on a proxy. |
| [redesign-from-first-principles](principles/redesign-from-first-principles.md) | Whether a changed requirement calls for rethinking the existing design rather than bolting on another exception. |
| [separate-before-serializing-shared-state](principles/separate-before-serializing-shared-state.md) | Whether concurrent writers can own separate targets and, if not, which shared invariant they must serialize. |
| [sequence-verifiable-units](principles/sequence-verifiable-units.md) | In what dependency order to finish and verify units of a migration, sweep or staged delivery. |
| [subtract-before-you-add](principles/subtract-before-you-add.md) | Whether removing obsolete machinery or correcting the existing owner avoids adding machinery to a code, test or behavior-bearing config change. |
| [test-behavior-not-implementation](principles/test-behavior-not-implementation.md) | Whether to add, change or keep a test based on the observable contract it distinguishes, not its current wiring. |
| [type-system-discipline](principles/type-system-discipline.md) | How types and signatures can encode legal values and distinct concepts instead of leaving those guarantees to callers. |

The shared [formal-check technique](formal-check.md) remains a reference for formal verification workflows. It does not duplicate their creation, maintenance or model-report entrypoints.
