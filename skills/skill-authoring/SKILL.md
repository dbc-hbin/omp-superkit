---
name: skill-authoring
description: "Create or revise a reusable skill, validate its discovery and instructions, and deliver it to the requested destination."
disable-model-invocation: true
---

# Author a skill

Use this when the requested deliverable is a reusable skill. “Turn my PR description rules into a skill” calls for editable source. “Write this PR description” calls for the description.

For a personal working style, use [Create a personal workflow skill](../create-personal-workflow-skill/SKILL.md) to gather the rules, then use the drafting method below. A reusable verifier has its own workflow for [live creation](../create-verification-skill/SKILL.md), [live maintenance](../maintain-verification-skill/SKILL.md), [formal creation](../create-formal-verification-skill/SKILL.md), and [formal maintenance](../maintain-formal-verification-skill/SKILL.md).

## Gather what the skill needs

Read the named skill or closest existing owner, its callers, applicable project conventions and actual tool contracts. Identify the output, inputs, permitted effects and observable completion condition. Find an example that should trigger the skill and a nearby request it should leave alone. For a revision, preserve unrelated rules and deliberate exceptions.

## Draft and validate

1. Write a complete `SKILL.md` with YAML frontmatter. Set `name` to the containing skill directory and use `description` to identify the task. Give instructions in execution order. Keep prose that changes a decision, point to the owner of existing rules, and use the project's actual commands and tool names. Include required companion files.
2. Match the requested destination. Return editable source for a draft. Apply a requested revision to its editable source. For a requested project installation, use the project's supported discovery path (OMP defaults to `.omp/skills/<name>/SKILL.md`). If the destination is managed, locate its editable source or return the draft with the specific missing access.
3. Parse frontmatter and resolve every reference from its containing file or through OMP's skill routes. For a structural change, exercise the trigger and adjacent non-trigger and check the changed output or effect on a representative input. For a subjective style skill, use concrete examples and the user's feedback. Distinguish a walkthrough from an observed run.

Drafting and validation alone don't start a tuning loop. For requested iterative improvement use [Agent evals](../agent-evals/SKILL.md#choose-one-path). Tune the actual selector (description or routing table) separately from the body. Track first-choice misses, false triggers on neighboring tasks and output quality. A direct invocation tests the body, not discovery.

Return the source or edited path, key design decisions, and the validation result. Include a PR or installation only when requested.

[Source and MIT notice](../superstack/ATTRIBUTION.md).
