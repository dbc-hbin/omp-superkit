---
name: explain-how-code-works
description: "Explain how code works, where behavior belongs, and which contracts hold."
disable-model-invocation: true
---

# Explain how code works

Read the code without changing it. Write for a senior engineer new to this area. If several paths fit the question, state your interpretation and proceed.

Give one read-only native worker the user's question and this brief to investigate and draft in one pass. Edit only for clarity and conversation context. If unavailable, do both yourself.

1. Trace the exact case from a real input or entry point through the code that owns the decision to the caller's or user's result. Follow relevant process, module, and storage boundaries.
2. Explain inputs, outputs, invariants, failures, and who owns each key state change. Justify placement advice by showing which layer owns the rule and how callers depend on it.
3. Lead with the mental model, then walk the example. Cite key source locations. Distinguish code analysis from runtime observations. Name unresolved branches and explain why.

For the history behind a choice, use [design rationale](../explain-design-rationale/SKILL.md).
