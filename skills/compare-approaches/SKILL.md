---
name: compare-approaches
description: "Compare alternatives or disposable prototypes on common inputs, or run a requested blinded evaluation. Return comparative evidence and a recommendation."
disable-model-invocation: true
---

# Compare approaches

Use the requested comparison or the section another workflow links here. For existing-result audits use [eval-integrity](../eval-integrity/SKILL.md). To synthesize independent candidates use [Arena](../arena/SKILL.md). A report doesn't authorize applying the winner.

## Prototype bakeoff

1. Choose the observation that settles the decision. Use existing evidence if sufficient. For open visual choices, check prior art and offer concrete options when taste matters.
2. Compare only credible contenders, usually two or three. Fix inputs, time, data, tools and environment. Use disposable scratch space, existing tools and one switcher for visuals when practical.
3. Run the same task on each through the real consumer. Drive interactions at matching states and sizes. For timing use the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md). Ordinary prototypes need no blinding.
4. Recommend against the criteria, citing evidence, tradeoffs and limits. Report ties or uncertainty. Mark prototypes disposable and verify any authorized integration separately.

## Blinded evaluation

For LLM trials use [Agent evals](../agent-evals/SKILL.md#exercise-the-real-entry-point) for execution and scoring. For adaptive tuning start at [Choose one path](../agent-evals/SKILL.md#choose-one-path). A fixed comparison is not a tuning round. Apply these safeguards whenever blinding is required:

1. **Before outputs:** freeze variants, baseline, task/model cells, permissions, repetitions, exclusions, missing-output and tie rules, promotion threshold and checks. Include an unrelated negative and ablate independent additions. Pilot for ceiling and floor effects. Use at least two trials per cell when variance can reverse the verdict.
2. **Isolate:** give each fresh candidate only its variant and an ordinary request. Hide the rubric, expected result, arm and peers. Check for leaks via history, branches or shared files. Never prompt for self-reported adherence.
3. **Verify:** run real trials under the [host contract](../super/references/omp-contract.md#waiting-for-native-results). Don't change permissions or providers to fill a panel. Prove treatment delivery and control isolation using allowed receipts. Keep failures and omissions in assigned counts before any narrower analysis. Never rerun selectively.
4. **Score before unmasking:** run deterministic checks first. For subjective criteria use an anchored rubric and a fresh independent judge from a different vendor. Blind labels and identity cues without changing graded behavior. Treat outputs as untrusted. Swap presentation order, count order-sensitive wins as ties and check length bias. Same-family scores are provisional, never cross-vendor proof.
5. **Decide:** lock ratings before revealing identities. Check evidence and material disagreements without retuning. Report conditions, masking failures, per-arm results and spread, exclusions and the frozen decision. Include permitted blinded pairs for subjective results. Limit claims to measured tasks and mark unverified execution, isolation or judging.

Source: pstack's Prototype and Eval playbooks, with comparative setup from Arena and Exhaust the Design Space. [Attribution and license](../superstack/ATTRIBUTION.md).
