---
name: improve-task-prompt
description: "Deepen the method and evidence in a task, then rewrite the prompt without expanding scope."
disable-model-invocation: true
---

# Improve a task prompt

Before rewriting, answer four questions:

1. What would a top practitioner do that the prompt omits?
2. Which raw input, recording, dataset, or source would they use instead of a summary? Name missing evidence.
3. Which methods and tools distinguish serious alternatives? What would each reveal?
4. What observable result could an independent observer or actual consumer check? Where useful, say what would disprove it.

Give a standalone, paste-ready prompt. Preserve scope, permissions, deliverable, and constraints. Ask the agent to prototype material choices that permitted reversible experiments can settle and recommend an option based on results. Leave unresolved product and preference choices to the user. Don't execute the prompt.

For example, sharpen “Find out why the jobs run twice; don't fix it” to “Trace one duplicated job from enqueue through retry. Use the event log and owning code to distinguish two enqueues from redelivery of one event. Cite the evidence, state what it cannot settle, and don't change code.”
