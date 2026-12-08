# Anti-slop: design from the product, then inspect the result

Use for new visual directions, redesigns, and requests to remove AI-looking design. A small change in an established UI keeps its existing direction and applies only relevant checks. Pure behavior fixes do not acquire a redesign phase. This is an internal frontend reference, not the prose-only `unslop` skill or a new command.

## Establish the design contract

The user's brief, supplied reference and current project design system govern the surface. Preserve deliberate fonts, colors, materials and components; older style-reference defaults and saturated-pattern warnings do not override them. Accessibility and functional requirements still apply.

Choose the purpose of the actual surface, not the entire product:

| Surface purpose | Spend effort on | Avoid imposing |
| --- | --- | --- |
| Persuade: landing, pricing, campaign | A specific proposition, credible product evidence, useful differentiation and a clear action | A stock SaaS section sequence or mandatory cinematic hero |
| Operate: dashboard, settings, editor | Task flow, scanability, useful density, predictable controls and state feedback | Decorative entrances, display typography in controls, novelty for its own sake |
| Read: documentation, article, report | Structure, navigation, real-language typography and comprehension | Marketing chrome or spectacle around every section |
| Experience: portfolio, gallery, showcase | The work itself and an intentional expressive treatment | Chrome and effects competing with the artifact |

Reuse the existing brief or change description. State the audience and job, real content or assets, intended character and applicable constraints. For a new direction, describe the concrete choice that belongs to this subject: content structure, imagery, typography or interaction. Replacing the product name should not leave a marketing page equally convincing for an unrelated business. Familiar task UI may intentionally share standard patterns.

## Inspect before deciding what to change

Read the governing tokens/components. For existing UI, inspect the current surface at the relevant widths and states using the [Visual QA baseline](../../../visual-qa/SKILL.md#pre-change-baseline-for-existing-ui). New work starts from its brief, content and references; inspect the first working render during verification. A screenshot-only review can assess appearance, not prove interaction behavior. With source alone, report code-backed issues and mark visual judgments unverified.

Keep findings in the existing gap ledger or change description: location, governing intent, observed evidence, user consequence, concrete correction and disposition. Trace a token or component to the affected surface before calling it inconsistent. Distinguish a broken contract from a design judgment; explain the latter's tradeoff rather than presenting preference as a measured defect.

- **Refinement:** fix observed problems while retaining identity, factual content, functionality and unaffected layout.
- **Redesign:** replace the visual direction when requested; preserve the product's facts, tasks and constraints. Keep section order and content unless restructuring is part of the authorized redesign.
- **No supported problem:** leave the screen alone. Do not reskin a good design to demonstrate activity.
- A review-only request stops at findings. An authorized improvement request proceeds; this procedure adds no blanket approval pause.

## Review signals, with their counterexamples

Signals prompt inspection; their presence is not a failure.

| Candidate | Ask | Keep it when |
| --- | --- | --- |
| Repeated cards, nested panels, identical section rhythm | Does this grouping describe relationships, or turn every paragraph into the same component? | Items need independent selection, comparison or navigation; panels own separate tasks |
| Eyebrows, numbers, badges, dividers, repeated subtitles | What classification, sequence, status or navigation information does it add? | A real category, step, live status or necessary distinction is communicated |
| Gradient headlines, glow, glass, blobs, accent stripes, constant motion | Does the treatment express the subject or compete with its content and action? | A supplied reference or deliberate brand/experience makes it appropriate |
| A familiar palette or typeface | Are roles, language coverage, hierarchy and contrast right for this product? | The existing system or task benefits from it; popularity alone says nothing |
| Cream-and-serif, dark-and-neon, newspaper styling or another fashionable substitute | Did the brief lead here, or did a different template replace the previous one? | The subject, content and reference support the choice |
| Generic slogans, vague buttons, fake proof and ornamental metrics | Can a user tell what happens and what the product actually offers? | Copy is specific and claims are supported; existing factual content is preserved or flagged for clarification |

Use lists, prose, tables, diagrams, cards or real product previews according to information relationships. Do not force variety into consistent operational UI. Concentrate expressive detail where it conveys product character; quiet surrounding chrome without flattening meaningful imagery, data, material or the user's chosen aesthetic.

Never invent customers, testimonials, adoption counts or results. Use approved assets and real product material where available. Clearly identify conceptual imagery; an illustration is not product evidence. Missing assets require a working content-led composition or an explicit unresolved dependency, not a broken image or a fake screenshot.

## Apply the scoped corrections

Resolve content and information structure before typography and spacing depend on them. Then reconcile color, controls and icons; add or refine imagery and motion only where the brief or findings justify it. These are dependencies, not mandatory passes over unaffected parts.

Use precise action names and consistent completion/error wording. Preserve essential labels, explanatory text, inputs and data. Empty and failed states should explain the next available action; use the existing [state-and-flow contract](../perfection/state-and-flow.md) when behavior changes.

Check the real language, not Latin placeholder text. For Korean, Japanese or Chinese, verify glyph coverage, loaded or intentional fallback fonts, weights, punctuation and actual line breaks. Set the correct language; Korean word grouping and Japanese/Chinese punctuation need different handling. Do not apply Latin tracking, casing or line-length defaults mechanically. Long labels and mixed-script content must remain usable.

Keep task feedback prompt and interruptible. Expressive motion may serve a chosen experience; it is not mandatory on every hero or card. Honor reduced motion, keyboard use and the platform's conventions. Use existing runtime tools and components; no package, animation framework, image service or remote design fetch is required by this reference.

## Verify and stop

Run the applicable [technical scan](../perfection/detect.md) and existing Visual QA, with matched before/after conditions for existing UI. An empty detector result does not establish visual quality.

Review the result against the brief: subject-specific choices, coherent hierarchy, readable craft and usable tasks. Have the existing independent reviewer assess significant visual work from the actual render and brief, without the author's self-score; do not create another review role. Address concrete findings, not a target aesthetic score. If rendering is unavailable, disclose that limitation.

Stop when the agreed issues are resolved and the affected behavior, accessibility, content and reference fidelity hold. Report what changed, what intentionally stayed, the actual checks and remaining uncertainty. Do not keep changing a valid direction merely to make it more unusual.

## Source lineage

This scoped synthesis adapts selected procedures from Anthropic frontend-design, Paul Bakaus's Impeccable, Damir Sokolovsky's Unslop, and Julien Thibeaut's improve-ui, with comparison against Taste Skill and Vercel's Web Interface Guidelines. See [source pins, licenses and adaptation notes](../../ATTRIBUTION.md#8-researched-anti-slop-procedure). The pinned reference libraries remain unchanged; these notes do not install upstream runtimes or claim comparative model-quality results.
