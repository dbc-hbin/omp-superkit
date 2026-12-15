---
name: reframe-with-domain-terms
description: "Teach the expert terms for a problem and rewrite the user's description with them."
disable-model-invocation: true
---

# Reframe the problem with domain terms

Read the user's description and inspect the referenced work, not just a recap. Reframe only. Don't implement.

1. If several problems fit, give two or three serious interpretations. Name each term and the observation that distinguishes it. Explain which fits best and why.
2. Rank 8 to 12 terms by how much they change the work or investigation. Don't pad the list. For each, give a plain one-sentence definition, the exact part of the description it names, and a concrete task the user can give an agent. Link a real project, paper, or system using that meaning. Open every citation and drop any you can't confirm.
3. Compare two or three neighboring fields that solve the problem under other names. Explain what transfers, where each comparison fails, and which terms help here.
4. Identify overlooked requirements, failure modes, and tradeoffs. Separate observed problems from plausible concerns.
5. End with the description rewritten using the useful terms in context. Preserve the goal and constraints. Don't turn an undecided choice into a requirement.
