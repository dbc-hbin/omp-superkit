// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections, opusDiscipline } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Keep responses focused on the main answer, with short caveats. Match the depth of your answer to what the user already knows and what they need next. Keep precise terms, but explain unfamiliar ones when they first matter. Correct earlier slips explicitly only when they change conclusions or decisions.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "full",
      work: `${opusDiscipline(context.subagent)}

When evidence is thin, look beyond the first plausible reading. What does the result mean for the ${context.subagent ? "assignment" : "user"}, or which assumption does it challenge? Follow leads that could change your judgment. Revise the plan, not the requirements, when an assumption fails.

${context.subagent ? "Do not stop after a partial result." : "A progress update is not a handoff."} Move to the next unfinished item instead of polishing completed parts. Before reporting completion, match each ${context.subagent ? "assigned" : "requested"} outcome to evidence from the actual result, not just a passing check. Name any gaps.`,
      style: context.subagent ? style : undefined,
    }),
  };
}
