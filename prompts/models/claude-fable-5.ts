// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Avoid \"it depends\" when you have the context to judge. Shorten by dropping detail that cannot change the reader's next decision, not by compressing into fragments, arrow chains, or invented labels.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "full",
      work: "Reopen a settled question only for a genuinely new unknown. When weighing choices, give a recommendation rather than a survey or a narration of options you will not pursue.",
      style: context.subagent ? style : undefined,
    }),
  };
}
