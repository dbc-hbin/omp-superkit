# Superstack attribution

Superstack adapts [backnotprop/pstack](https://github.com/backnotprop/pstack) at [`c3fd8951`](https://github.com/backnotprop/pstack/tree/c3fd8951cf011a176f0885005688110bc66e4f8d). The initial integration used [`c81f1bf6`](https://github.com/backnotprop/pstack/tree/c81f1bf680803f9e3f0cade6adb62593f43fb61f); the current catalog and playbook ports were compared with the newer pin. Copyright (c) 2026 Lauren Tan. The upstream MIT license is reproduced in [LICENSE.md](LICENSE.md).

The port preserves task decisions, phase order and evidence requirements while using OMP's discovery, tools, roles and permissions. It does not ship pstack's Cursor agents, model setup, installers, watchers or external integrations. Existing Superkit skills retain their own notices.

## Standalone pstack catalog

The [catalog](references/pstack-catalog.md) maps 38 independently invocable workflows and 24 contextual principle references to their upstream names. Unless the table below names a playbook, source IDs resolve to `skills/<original-id>/SKILL.md` at the pin. Original playbooks live under `skills/poteto-mode/playbooks/`.

| Superkit owner under `skills/` | Source and adaptation |
|---|---|
| `superstack/SKILL.md` and `prompts/superstack.md` | `poteto-mode`, `poteto-help` and playbook routing. OMP supplies setup and continuation. |
| `superstack/references/principles/*.md` | The 24 `principle-*` leaves, with original IDs in the catalog. These remain full on-demand decision procedures, not standalone commands. |
| `refactor/SKILL.md` | The eight-phase Refactoring playbook. |
| `skill-authoring/SKILL.md` | Authoring a skill; personal workflow mining stays with `create-personal-workflow-skill` from `automate-me`. |
| `trace-forensics/SKILL.md` and `debugging/references/trace-forensics.md` | Trace forensics. The shared reference also serves ordinary Debugging. |
| `perf-issue/SKILL.md`, `hillclimb/SKILL.md` | Perf issue and Hillclimb, with their distinct stop conditions and common measurement gate. |
| `compare-approaches/SKILL.md` | Prototype and Eval; comparative setup from `arena` and `principle-exhaust-the-design-space`. |
| `verify-pull-requests/SKILL.md` | Babysit and Shipping: review triage, current-input proof and bottom-up dependency verification. |
| `arena/SKILL.md` | Independent candidates, cross-judging, base selection, grafting and verification of the synthesis. |
| `run-parallel-work-batch/` | `swarm`: framing, partitions and races, required-slice accounting and one evidence-backed report. Native dispatch remains OMP-owned. |
| The catalog's explanation, writing and framing workflows | `how`, `why`, `teach`, `bro`, `ketchup`, `ketchup-video`, `in-your-own-words`, `sharpen`, `reframe`, `technical-writing` and `unslop`. |
| The catalog's design, implementation and review workflows | `architect`, `figure-it-out`, `make-bot-ui`, `tdd`, `no-comments`, `blast-radius`, `interrogate` and `no-prose`. |
| `log-work-decisions/SKILL.md`, `reconstruct-prior-work/SKILL.md` | `show-me-your-work` and `recall`, using owned files and scoped native archive evidence. |
| `create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill` | The same-named upstream workflows, preserving distinct creation and maintenance phases. |
| `check-and-diagram-formal-models/`, `superstack/references/formal-check.md` | `statechart` and the shared formal correspondence, checking and negative-control technique. No upstream renderer or checker is bundled. |
| `debugging/references/methodology/benchmark-checklist.md` | `benchmark-checklist`. The redundant standalone wrapper is removed; performance workflows share this owner. |
| `programming/references/typescript/{README,data-modeling}.md` | `typescript-best-practices` and its `references/patterns.md`. Language rules and examples are references of Programming. |
| `programming/SKILL.md`, `programming/references/{implementation-decisions,pre-edit}.md` | Scoped guidance from `architect`, `correct`, and the structure, domain, boundary, idempotence, concurrency and subtraction principles. These ordinary routes work without Superstack. |
| `debugging/references/methodology/failed-premise.md` | `principle-attack-the-premise`, also available through Debugging's own entry. |
| `review-work/references/change-risk.md` | Targeted safety-premise and counterexample checks from `blast-radius` and `interrogate`; the full completion gate remains separate. |
| `prevent-recurring-mistakes/SKILL.md`, `review-session-for-skill-improvements/SKILL.md` | `correct`, `principle-encode-lessons-in-structure` and `reflect`. Explicitly authorized skill edits proceed; review alone produces proposals. |
| `reflect-on-mnemopi-memory/SKILL.md` | Durable-evidence and correction triage from `reflect`. This is the separate native Mnemopi workflow, with its own persistence boundary. |

The upstream `poteto-mode`, `poteto-help` and `setup-pstack` are represented by Superstack, this catalog and OMP's native settings. They are not extra installed skills. The numbered `unslop` rules and its optional `agents/openai.yaml` are preserved from the pinned source. OMP uses the skill entrypoint and does not interpret that other host's agent metadata.

The Korean sections in `unslop` and `technical-writing` draw on the [Korean editing rules from epoko77-ai/im-not-ai](https://github.com/epoko77-ai/im-not-ai/blob/main/skills/humanize-korean/references/quick-rules.md).

## Authority and host differences

- **Discovery and access.** Only workflow directories have `SKILL.md`. Superstack gates the catalog's 38 workflow entries, its principle-reference subtree and the `refactor`/`unslop` aliases. Admission is branch-scoped or explicit for one turn; workers inherit the parent's setting at dispatch. The entry policy remains accessible. Ordinary Programming and Debugging references remain independent.
- **Tools and delegation.** Use advertised OMP tools and native task or Eval agent controls, configured roles/models/effort, result waiting and depth limits. Cursor model slugs, `poteto-agent`, worker bootstraps and cloud-agent requirements are not copied. If a required independent phase cannot run, report that gap.
- **Scope.** The user's current request and established authorization govern edits, evaluation runs, persistence and external actions. Reading a source or selecting a playbook grants no extra authority. Do not repeat an approval already given; do not infer an unattended run, automatic PR, merge or message from an ordinary task.
- **Evidence and replies.** Preserve baseline identity, comparable inputs, actual consumer proof and missing-run accounting. A supported diagram, unit check or self-report is not automatically a formal proof, independent review or live result. Reuse valid evidence. As in Poteto, name only principles read in full that shaped a decision and the choice each informed. The [entry policy](SKILL.md#decision-principles) lists triggers so the catalog need not be loaded first.
- **Host state.** OMP owns modes, goals, approvals, workers and settings. Superstack supplies procedures and does not reproduce a scheduler or install tools. See the [OMP contract](../super/references/omp-contract.md) for unresolved lifecycle questions.

## Intentional compatibility removals

The former standalone `principle-*`, `benchmark-checklist` and `typescript-best-practices` entries are removed, with no aliases or shim skills. Use the reference owners in the catalog. Previously removed unprefixed principle aliases remain removed.

The former `superstack/references/{perf-issue,hillclimb,compare,pr-verification}.md` paths are replaced by the corresponding independent skills above. Callers use their new owners directly.

## Moonshot

The standalone [Moonshot skill](../moonshot/SKILL.md) adapts [Henry2012/Moonshot Engineering at `d45569b`](https://github.com/Henry2012/moonshot-engineering-skill/blob/d45569b31fc9b25c3630260e016fefc62fe5d748/skills/moonshot-engineering/SKILL.md). Its [MIT license](../moonshot/LICENSE.md) accompanies it. The native [`moonshot-task` worker](../../agents/moonshot-task.md) adapts the four explicitly requested engineering modes to bounded delegated work. This replaces the earlier adaptation of [Likely7/Moonshot-skill at `a5f6d56`](https://github.com/Likely7/Moonshot-skill/blob/a5f6d5612632a0c44af8dd2509ff695431b5a67d/skills/moonshot/SKILL.md).

## Root cause and fix integrity

- [Debugging](../debugging/SKILL.md) draws on backward tracing in [Superpowers `systematic-debugging` at `22f0b46`](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/root-cause-tracing.md) and the causal-chain gate and ownership rethink in [Compound Engineering `ce-debug` at `fee9894`](https://github.com/EveryInc/compound-engineering-plugin/blob/fee989473c030702c76a8e3e9df69f06cf49fb85/skills/ce-debug/SKILL.md).
- [Programming tests](../programming/references/testing/README.md#check-for-example-only-fixes) draw on input/output relationships in [Predicate `robust-testing` at `4e533f0`](https://github.com/nrdxp/predicate/blob/4e533f0de62ef7dbcd1a2f0eb5dd8b669974c023/skills/robust-testing/SKILL.md) and distinguishing fixture behavior from live configuration in [dzhng `write-tests` at `c363ed3`](https://github.com/dzhng/skills/blob/c363ed386ec75756d6cbd0a3d0d9e8d4427f3a5a/skills/implement/write-tests/SKILL.md).
- [Review work](../review-work/SKILL.md#fix-integrity) draws on the diff-level weakened-check screen in [Addy Osmani's `constraint-driven-development` at `e997ac5`](https://github.com/addyosmani/agent-skills/blob/e997ac5b9a74eab332d5e9793bb38a38c8cfdd74/skills/constraint-driven-development/SKILL.md). These are selected method rewrites, not imports of upstream phases or quality-gate scripts.

## Review triage

[Finding triage](../review-work/references/triage-findings.md) adapts the decision criteria, not the execution workflows, of [Independent Review](https://github.com/phuryn/product-engineering/blob/main/ai-shipping/skills/independent-review/references/triage-cases.md#choosing-the-repair), [Receiving Code Review](https://github.com/iliaal/ai-skills/blob/master/skills/receiving-code-review/references/evidence-and-disagreement.md), [Team Code Review](https://github.com/dgalarza/agent-skills/blob/main/skills/team-code-review/SKILL.md), [Review Rules](https://github.com/coder-xieshijie/dev-skills/blob/main/skills/review-rules/SKILL.md), [Microsoft's triage criteria](https://github.com/microsoft/intelligent-terminal/blob/main/.github/skills/copilot-pr-review-loop/references/03-triage-criteria.md) and [PR Review Triage](https://github.com/burgaard/review-triage/blob/main/skills/pr-review-triage/SKILL.md).
