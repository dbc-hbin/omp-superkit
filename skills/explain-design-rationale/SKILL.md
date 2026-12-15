---
name: explain-design-rationale
description: "Explain a design decision or tradeoff from the historical record and cite its evidence."
disable-model-invocation: true
---

# Explain design rationale

Explain the choice from the historical record. Do not change the system.

1. Find the commit and review or discussion that introduced the exact behavior, limit, or choice. Check later changes for superseded reasons.
2. Read participants' accounts of the problem, constraints, alternatives, tradeoffs, and evidence. Fill gaps with issues, design notes, postmortems, tests, or measurements available at the time. Use current code to check what still holds, not to infer intent.
3. Lead with the supported answer. Verify each source and cite it beside the decision. Separate recorded reasons from inference. Flag gaps, including unexplained thresholds or alternatives the record never mentions.

For "why does this input fail now?", trace the cause with [how code works](../explain-how-code-works/SKILL.md). Add history only to answer a separate question.
