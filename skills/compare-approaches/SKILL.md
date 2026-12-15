---
name: compare-approaches
description: "Compare alternatives or disposable prototypes on common inputs, or run a requested blinded evaluation. Return comparative evidence and a recommendation."
disable-model-invocation: true
---

# Compare approaches

Use the requested comparison or the section another workflow links here. For existing-result audits use [eval-integrity](../eval-integrity/SKILL.md). To synthesize independent candidates use [Arena](../arena/SKILL.md). A report doesn't authorize applying the winner.

## Prototype bakeoff

1. **Set criteria.** Name the observation that settles layout, interaction, behavior or cost. Reuse comparable artifacts. If the contract or source settles it, report that evidence without prototyping. For open visual directions, inspect references or prior art and offer concrete choices if user taste matters.
2. **Build only contenders.** Usually two or three alternatives suffice. Hold representative input, expected behavior, time, data, tools and execution conditions equal except for the variable under study. Use owned scratch space outside the product. For visuals, use the lightest rendering stack and one switcher when practical. Use existing tools without production abstractions or new test frameworks.
3. **Observe.** Run the same task on each, sequentially or independently through OMP. Drive UI interactions and capture relevant states. Inspect actual behavior outputs. For timing use the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md). Ordinary prototypes need no blinding.
4. **Recommend.** Report observations against criteria, artifact paths, tradeoffs and recommendation. Call a tie or inconclusive result when evidence can't separate candidates. Mark prototypes disposable. Verify any authorized integration separately.

## Blinded evaluation

For blinded comparisons such as two prompts on one task, scale actual runs to the decision. A rubric or simulated output doesn't count.

1. **Freeze the design before candidate outputs.** Fix variants, common baseline, task/model cells, repetitions, exclusions, missing-output and tie rules, promotion threshold, model settings and permitted tools per comparison. Define deterministic checks. Add a short anchored rubric only for subjective criteria. Add an unrelated negative control for over-trigger risk and an ablation for independent additions needing justification. Pilot the unchanged baseline for ceiling or floor effects. Predeclare enough trials to expose variance, at least two per cell if it could reverse the verdict.
2. **Isolate inputs.** Use fresh native sessions or stateless calls with equivalent context. For tools, seed identical workspaces without shared writes or access to sibling variants, outputs or history. Give each candidate only its variant and an ordinary request. Use ordinary project names. Hide rubric, expected result, arm, setup and peers. Don't ask which principles they followed.
3. **Collect every run.** Follow authorized host schemas and the [native wait contract](../super/references/omp-contract.md#waiting-for-native-results) for delegated runs. Never switch providers or permissions to fill a panel. Retain terminal results and relevant artifacts, including failures and omissions. Never selectively rerun for score.
4. **Check adherence.** Inspect only relevant transcripts or supported native records. Verify full treatment loading by actual read or recorded native delivery, not a path, title or self-report. Confirm control didn't read the variant, sibling artifacts or identifying setup. Qualify claims if records are unavailable. Grade behavior from calls and artifacts. Report all assigned runs before excluding dropouts or non-adherence in a narrower analysis.
5. **Score before unmasking.** Run deterministic checks first. For subjective scores, give a fresh independent different-vendor judge the task, frozen rubric and all neutrally labeled outputs. Hide the mapping and strip identity cues without altering graded behavior. Report any masking failure or shared mapping. Same-family scores are provisional and cannot meet a preregistered cross-vendor requirement. Swap pairwise order, count order-dependent wins as ties and check for length bias. Lock ratings before revealing identities.
6. **Synthesize.** Read all usable outputs, check scores against cited evidence and investigate material disagreements without retuning the rubric. Report variable, cases, conditions, masking, per-arm results, spread, failures, omissions and decision under the frozen rule. Include blinded pairs when human-readable quality matters. Limit recommendations to observed tasks. Flag missing execution, isolation or judging as unproven.

Source: pstack's Prototype and Eval playbooks, with comparative setup from Arena and Exhaust the Design Space. [Attribution and license](../superstack/ATTRIBUTION.md).
