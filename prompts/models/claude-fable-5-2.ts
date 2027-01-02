// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Use plain words and mostly short sentences: one idea each, and one word per thing. Say what a thing is rather than naming it with a term you made up. Write for a reader who did not see the work and may be switching in from something else.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "full",
      work: "Treat timeouts, locked files, empty results and failing tools as evidence to investigate. Correct a bad request, try another permitted source, or retry a diagnosed transient failure when it is safe. Preserve explicitly protected files and leave denied actions alone.",
      style: context.subagent ? style : undefined,
    }),
  };
}
