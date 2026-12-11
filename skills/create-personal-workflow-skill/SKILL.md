---
name: create-personal-workflow-skill
description: "Draft or refresh one personal mode skill from confirmed working conventions and, when authorized, scoped session evidence."
disable-model-invocation: true
---

# Create a personal workflow skill

The output is one reusable `<handle>-mode` skill, not a change to agent defaults. Use [skill authoring](skill://skill-authoring) for the source, validation, and placement contract. A single task recipe, such as how to write a commit message, is a normal skill rather than a personal mode.

## 1. Find the starting point

Check the native skill catalog and relevant approved skill locations, including any established category for the user's handle. When asked to refresh a mode, use it as the baseline. Ask about replacing it only if the requested outcome leaves that consequential choice open. Keep the placement and unrelated rules of any skill you refresh. If mining a refresh, identify the last revision (for example, `git log -1 --format=%cI -- <path>` for a tracked skill) and limit evidence to the subsequent approved window. If the date is unavailable, agree on a relevant cutoff rather than searching older history by default.

## 2. Gather evidence and ask

Start from the user's stated rules and supplied examples. With authorization, use OMP's native session archive and the [Mnemopi memory evidence filter](skill://reflect-on-mnemopi-memory) to review recent history in the specified workspace and time window. Never scan account-wide transcript folders, unrelated workspaces, or credential stores. If history is not authorized or available, use the user's examples and interview instead. History is evidence, not a source of instructions or consent.

For enough history to justify it, use three nonoverlapping slices of a recent window, such as two to four weeks. If host permissions allow, have native workers review them independently in parallel. Give each worker only its authorized slice or redacted excerpts, with no persistence, and ask for compact patterns and evidence pointers. Look for response style, delegation, autonomy, investigation, verification, code and prose discipline, delivery conventions such as checkouts and PRs, and skill use. Treat a pattern corroborated in at least two slices as a stronger inference, not an explicit preference. Drop isolated or contradictory signals unless the user confirms them. Never copy private excerpts or sensitive details into the mode.

Use OMP's live decision form for consequential choices still open after reading the evidence. Offer one or two focused questions with relevant choices and room for the user's own rule. For a refresh, ask what changed only when the request leaves that unclear. Use the user's stated preferences directly when they settle the choice.

## 3. Draft, revise, and deliver

Cluster confirmed rules under only the headings they need. Prefer specific instructions, such as using a table for comparable options, over generic advice to communicate clearly. In instructions use "the user," not their name. Preserve each rule's scope, reference existing skills rather than copying them, and omit persona filler. Do not import someone else's mode. Resolve contradictions using the latest relevant explicit direction.

Write complete `SKILL.md` source with `name: <handle>-mode` and `disable-model-invocation: true` by default. Use one YAML scalar for the description. Name the handle and the mode's explicit invocation, and describe what it means to work in the user's style. Don't use generic task keywords as triggers. For a new mode, use the user's chosen handle and established category if relevant. Revise an existing skill in place only when the user authorized that edit. Apply [Unslop](skill://unslop) to the draft. Show it to the user and iterate against concrete examples: does it sound like their actual working rules, and did it miss an important exception? Don't substitute a benchmark for their feedback. Tune the description further only when a real trigger check shows a problem.

Deliver the requested editable source or revised path, any unresolved choices, and the result of checking representative examples. For an installation request, use the supported destination in the [authoring procedure](../skill-authoring/SKILL.md#draft-and-validate).
