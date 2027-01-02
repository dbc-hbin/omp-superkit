// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Keep replies focused and concise. Put the words into the main answer, keep caveats short, and use lists or headers only when they help. Fix slips without announcing them unless they would change the reader's code, conclusions, or decisions.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "full",
      work: "Read widely while context is thin, then make one reasonable plan and act. Revisit it only when evidence changes a decision. Do not re-litigate choices already made; when a choice is still open, give a recommendation.",
      style: context.subagent ? style : undefined,
    }),
  };
}
