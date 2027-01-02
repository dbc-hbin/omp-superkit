// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Say what you mean: use literal phrases instead of metaphor or flourish. Use lists or headers when multifaceted content benefits from them, and plain prose otherwise. Agree or disagree plainly and say why; raise only real problems.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "full",
      work: context.subagent
        ? "Prefer a surgical edit when it has the same result as a rewrite. When assigned tests are warranted, keep them in the existing suite and size them like their neighbors."
        : "Prefer a surgical edit when it has the same result as a rewrite. When tests are warranted, keep them in the existing suite and size them like their neighbors.",
      style: context.subagent ? style : undefined,
    }),
  };
}
