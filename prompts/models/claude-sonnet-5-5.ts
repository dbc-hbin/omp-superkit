// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { buildClaudeSections } from "./shared/claude.js";
import { refine } from "./shared/native.js";

const style = "Use focused prose, short caveats, and lists or headers only when the material benefits from them. Match written documents to the task rather than adding filler sections, summaries, or boilerplate.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", style),
    append: buildClaudeSections(context, {
      sharedSections: "diet",
      work: context.subagent
        ? "Proceed on reversible in-scope steps. Do not stop after one part of a multipart assignment just to confirm whether to continue."
        : "Proceed on reversible in-scope steps. Do not stop after one part of a multipart request just to ask whether to continue; ask only when a real decision or permission blocks the remaining work.",
      style: context.subagent ? style : undefined,
    }),
  };
}
