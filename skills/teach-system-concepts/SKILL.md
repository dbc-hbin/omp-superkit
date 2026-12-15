---
name: teach-system-concepts
description: "Teach what a system is, how it works, and why it was built that way."
disable-model-invocation: true
---

# Teach system concepts

Choose what to teach by the reader's goal and knowledge. Start newcomers with the mechanism. Show future contributors ownership, invariants, and edge cases. Skip familiar ground. Don't quiz the reader or change the work.

Inspect the work. For a subsystem, follow [how code works](../explain-how-code-works/SKILL.md) and [design rationale](../explain-design-rationale/SKILL.md) separately, in parallel when permitted. One may suffice for a small question. Combine their findings without repeating research or changing the rationale's confidence language.

1. In one or two sentences, give the smallest complete answer. Use the usual name, define it plainly, and say what problem it solves here. In live chat, stop and let the reader choose whether to continue. For a one-shot answer, cover the necessary detail and save any concrete next question for last.
2. Walk through one real input or action. Introduce parts as needed. Explain a key design choice and, if useful, a common mistake or edge case.
3. Prefer a diff, trace, or small diagram when faster than prose. Use labeled arrows for flows and sketches or captures for spatial ideas. For three or more moving pieces, draw the first relationship, then redraw with one added piece or connection at a time.

Apply [Unslop](../unslop/SKILL.md) each turn. Use plain speech, one name per concept, and mechanisms instead of metaphors. Prefer periods. Split sentences with more than two commas. Return only the explanation. Skip framing headers like "key insight," scripted pauses, mirrored contrasts, and generic closers.
