# pstack procedures in Superkit

Source: [backnotprop/pstack at `c3fd8951`](https://github.com/backnotprop/pstack/tree/c3fd8951cf011a176f0885005688110bc66e4f8d/skills). Superkit exposes 38 workflow skills while Superstack is active. Its 24 decision principles are on-demand references, not commands. OMP discovers `SKILL.md` entrypoints. See [provenance](../ATTRIBUTION.md#standalone-pstack-catalog) and [host differences](../ATTRIBUTION.md#authority-and-host-differences).

## Superkit entry points

The upstream `poteto-mode`, `poteto-help`, and `setup-pstack` are not separately shipped. Use [Superstack](../SKILL.md) as the workflow entry point, this catalog for help choosing a skill, and the native OMP model and agent controls for setup.

## Standalone ports of pstack playbooks

- [`refactor`](../../refactor/SKILL.md): Reshape code while preserving observable behavior.
- [`skill-authoring`](../../skill-authoring/SKILL.md): Create or revise a reusable skill and verify that OMP discovers it. Use the specialized workflows below for app or formal verifiers.
- [`trace-forensics`](../../trace-forensics/SKILL.md): Diagnose a supplied profile, trace, or snapshot without starting a live capture.
- [`perf-issue`](../../perf-issue/SKILL.md): Diagnose one reported slowdown on the real workload. Verify a fix only when requested.
- [`hillclimb`](../../hillclimb/SKILL.md): Improve one metric under fixed test conditions. Keep improvements that exceed measurement noise, do equivalent work, and pass regression checks. Declare success only when the target and minimum number of verified attempts are met.
- [`compare-approaches`](../../compare-approaches/SKILL.md): Compare alternatives on common inputs or run a requested blinded evaluation. Return evidence and a recommendation.
- [`verify-pull-requests`](../../verify-pull-requests/SKILL.md): Check PR status, review claims, or dependency order against the exact head and base.

## Workflow

- [`solve-open-ended-tasks`](../../solve-open-ended-tasks/SKILL.md): Plan and carry out a substantial change with unresolved execution choices when no narrower workflow fits. Source: `figure-it-out`.
- [`arena`](../../arena/SKILL.md): Cross-judge independent candidates and synthesize one deliverable. Use for an explicit Arena request or when architecture or impact review calls for synthesis.
- [`run-parallel-work-batch`](../../run-parallel-work-batch/SKILL.md): Run one bounded batch of independent slices or competing attempts and report results and gaps. Source: `swarm`.
- [`cross-review-code-changes`](../../cross-review-code-changes/SKILL.md): Challenge a specific change or design with independent probes. Report reproduced findings. Source: `interrogate`.
- [`log-work-decisions`](../../log-work-decisions/SKILL.md): Keep an ongoing decision record and verify it against the work before handoff. Source: `show-me-your-work`.

## Explanation and writing

- [`explain-how-code-works`](../../explain-how-code-works/SKILL.md): Trace how existing code produces a behavior and which contracts it relies on. Source: `how`.
- [`explain-design-rationale`](../../explain-design-rationale/SKILL.md): Explain why a design choice was made using evidence from its history. Source: `why`.
- [`teach-system-concepts`](../../teach-system-concepts/SKILL.md): Teach a system or concept to someone who wants to understand it. Source: `teach`.
- [`restate-user-intent`](../../restate-user-intent/SKILL.md): Restate the user's goal and constraints in your own words without executing the request. Source: `in-your-own-words`.
- [`improve-task-prompt`](../../improve-task-prompt/SKILL.md): Rewrite a task prompt with better methods and evidence without expanding or executing it. Source: `sharpen`.
- [`reframe-with-domain-terms`](../../reframe-with-domain-terms/SKILL.md): Distinguish plausible meanings of a vague brief and rewrite it using precise domain terms. Source: `reframe`.
- [`explain-last-reply-simply`](../../explain-last-reply-simply/SKILL.md): Restate the last answer in plain language. Source: `bro`.
- [`recap-current-session`](../../recap-current-session/SKILL.md): Summarize what changed in this session and list decisions the user still needs to make. Source: `ketchup`.
- [`recap-session-video`](../../recap-session-video/SKILL.md): Produce a short subtitled slide video of this session. List pending decisions separately. Source: `ketchup-video`.
- [`reconstruct-prior-work`](../../reconstruct-prior-work/SKILL.md): Reconstruct past attempts, decisions, current state, and the next step without resuming work. Source: `recall`.
- [`technical-writing`](../../technical-writing/SKILL.md): Write or edit technical docs, READMEs, PR descriptions, or commit messages for first-read clarity.
- [`unslop`](../../unslop/SKILL.md): Remove AI writing patterns while preserving meaning and intended tone.

## Design and implementation

- [`design-code-architecture`](../../design-code-architecture/SKILL.md): Compare designs before settling code boundaries, interfaces, or state ownership. Source: `architect`.
- [`build-bot-webhook-ui`](../../build-bot-webhook-ui/SKILL.md): Build a page that triggers a bot webhook through a server and verify delivery. Source: `make-bot-ui`.
- [`test-first-bug-fix`](../../test-first-bug-fix/SKILL.md): Prove a bug with a focused check that fails before the requested fix and passes after it. Source: `tdd`.
- [`remove-redundant-code-comments`](../../remove-redundant-code-comments/SKILL.md): Review comments in a scoped diff and the code problems they explain. Source: `no-comments`.
- [`assess-change-impact`](../../assess-change-impact/SKILL.md): Trace which consumers a change could break beyond the diff and test the key assumption. Source: `blast-radius`.

The original `typescript-best-practices` now lives in [Programming's TypeScript rules](../../programming/references/typescript/README.md) and [modeling examples](../../programming/references/typescript/data-modeling.md). The original `benchmark-checklist` lives in [Debugging's measurement checklist](../../debugging/references/methodology/benchmark-checklist.md). Both are shared references; their owning skills remain usable without Superstack.

## Verification

- [`create-verification-skill`](../../create-verification-skill/SKILL.md): Create a reusable project skill that drives the real app and maps its features. A one-off verification does not create a skill.
- [`maintain-verification-skill`](../../maintain-verification-skill/SKILL.md): Update an existing app-driving verifier by checking its feature map against source and a live run.
- [`create-formal-verification-skill`](../../create-formal-verification-skill/SKILL.md): Create a reusable project skill that checks an invariant with a formal tool and a negative control.
- [`maintain-formal-verification-skill`](../../maintain-formal-verification-skill/SKILL.md): Reconcile an existing formal verifier with changed code and rerun its controls.
- [`check-and-diagram-formal-models`](../../check-and-diagram-formal-models/SKILL.md): Explain an existing TLA+ model or Lean 4 proof with a diagram and report checker results separately. Source: `statechart`.

## Skill and guidance maintenance

- [`create-personal-workflow-skill`](../../create-personal-workflow-skill/SKILL.md): Turn confirmed personal working conventions into one reusable workflow skill. Source: `automate-me`.
- [`review-session-for-skill-improvements`](../../review-session-for-skill-improvements/SKILL.md): Review this session for skill improvements. Apply edits only when requested. For explicit memory work, use [Reflect on Mnemopi memory](../../reflect-on-mnemopi-memory/SKILL.md). Source: `reflect`.
- [`prevent-recurring-mistakes`](../../prevent-recurring-mistakes/SKILL.md): Use when the user explicitly asks to prevent recurrence or when at least two distinct observed cases violate the same invariant for the same reason. A one-off correction without a prevention request does not count. Source: `correct`.
- [`audit-agent-guidance`](../../audit-agent-guidance/SKILL.md): Audit agent instructions for rules that checks can enforce and guidance that still requires judgment. Source: `no-prose`.

## Decision principles

Start with the choice you are authorized to make. Use the table to find procedures that bear on that choice, not to match words in the prompt or check off principles. Read only matches. Different choices can call for different references, and none may match. Read a match in full using its link or the same file under `skill://superstack/references/principles/`. A full body already read or delivered counts for an unchanged decision. A table entry does not. The source ID is `principle-<filename stem>` unless an original ID is shown.

“Check the CI failure” and “Investigate why CI failed” pose the same question: which step first failed, and which later failures were consequences? Read [fix-root-causes](principles/fix-root-causes.md) to trace the cause, not to authorize an edit. A later “Fix it and add a regression test” changes the decision: follow the pre-edit route, then use [test-behavior-not-implementation](principles/test-behavior-not-implementation.md) to choose what failure the test must catch.

| Reference | Read before deciding… |
|---|---|
| [Test the shared assumption after failed fixes](principles/attack-the-premise.md) | What observation can disprove the assumption shared by different fixes that failed the same check. |
| [validate-system-boundaries](principles/validate-system-boundaries.md) ← `principle-boundary-discipline` | Where to validate and normalize external input so the core can rely on its invariants. |
| [build-rerunnable-tools](principles/build-rerunnable-tools.md) ← `principle-build-the-lever` | Whether a repeatable transform or check would replace enough nontrivial manual work to earn its cost. |
| [enforce-recurring-rules](principles/enforce-recurring-rules.md) ← `principle-encode-lessons-in-structure` | How to prevent a recurring violation at its owner, instead of repeating instructions. |
| [Compare competing design prototypes](principles/exhaust-the-design-space.md) | Which materially different designs to prototype and compare for an unsettled interaction or architecture. |
| [experience-first](principles/experience-first.md) | What the user should see or do when the better experience conflicts with implementation convenience. |
| [justify-measurements](principles/justify-measurements.md) ← `principle-explain-the-number` | Whether a performance or eval number represents comparable, successful work and supports the intended claim. |
| [fix-root-causes](principles/fix-root-causes.md) | Where behavior first went wrong rather than where the symptom appeared; if a fix is authorized, which owner to change. |
| [design-core-structure-first](principles/design-core-structure-first.md) ← `principle-foundational-thinking` | What data structures and state ownership the core needs before building logic on top. |
| [guard-the-context-window](principles/guard-the-context-window.md) | What to read, filter or delegate when bulk output would crowd out evidence needed for the next choice. |
| [prefer-smallest-complete-change](principles/prefer-smallest-complete-change.md) ← `principle-laziness-protocol` | How much change the complete outcome requires and whether an extra abstraction earns its place. |
| [make-operations-idempotent](principles/make-operations-idempotent.md) | How a retry, replay or resume recognizes the same logical operation without repeating its effect. |
| [migrate-callers-then-delete-legacy-apis](principles/migrate-callers-then-delete-legacy-apis.md) | How to move all known callers of a replaced internal API before removing its obsolete surface. |
| [Simplify data flow and state ownership](principles/minimize-reader-load.md) | How to make a value's source and writers clear without following unnecessary layers or reconstructing hidden state. |
| [model-the-domain](principles/model-the-domain.md) | Which domain states and transitions should replace repeated conditions or shape assumptions in stateful logic. |
| [use-reversible-defaults](principles/use-reversible-defaults.md) ← `principle-never-block-on-the-human` | Which practical, reversible default lets authorized work proceed without guessing a consequential requirement. |
| [Define and verify the migration target](principles/converge-on-verified-target.md) ← `principle-outcome-oriented-execution` | What final contract ends a migration and which intermediate breaks are acceptable before it holds. |
| [verify-at-real-consumer](principles/verify-at-real-consumer.md) ← `principle-prove-it-works` | Which real caller or user-facing path can prove the outcome instead of relying on a proxy. |
| [redesign-from-first-principles](principles/redesign-from-first-principles.md) | Whether a changed requirement calls for rethinking the existing design rather than bolting on another exception. |
| [separate-before-serializing-shared-state](principles/separate-before-serializing-shared-state.md) | Whether concurrent writers can own separate targets and, if not, which shared invariant they must serialize. |
| [sequence-verifiable-units](principles/sequence-verifiable-units.md) | In what dependency order to finish and verify units of a migration, sweep or staged delivery. |
| [subtract-before-you-add](principles/subtract-before-you-add.md) | Required before editing source, tests, or behavior-bearing configuration in Superstack, even for one line. Decide whether to remove, reuse, or fix the existing owner before adding code. |
| [test-behavior-not-implementation](principles/test-behavior-not-implementation.md) | Whether to add, change or keep a test based on the observable contract it distinguishes, not its current wiring. |
| [Enforce domain invariants with types](principles/type-system-discipline.md) | How to make the compiler reject invalid states, swapped values, or unhandled variants. |

The shared [formal-check technique](formal-check.md) remains a reference for formal verification workflows. It does not duplicate their creation, maintenance or model-report entrypoints.
