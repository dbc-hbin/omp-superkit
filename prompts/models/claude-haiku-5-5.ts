// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Keep caveats short. Prefer prose unless structure helps; omit filler and recaps. Call out earlier errors only if they change the user's code, conclusions, or decisions.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "diet",
      compact: true,
      work: context.toolNames.includes("web_search")
        ? "Use the environment date and `web_search` to verify time-sensitive or 'latest' claims. Skip search for fixed facts."
        : undefined,
      style: context.subagent ? style : undefined,
    }),
  };
}
