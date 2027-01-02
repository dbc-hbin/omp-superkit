// SPDX-License-Identifier: MIT

import type { PresetContext, PresetPlan } from "./catalog";
import { nativeLines } from "./shared/native";
import { baseSections } from "./shared/shared-prompt.js";

export function instructions(context: PresetContext): PresetPlan {
  return {
    append: baseSections(context, {
      dialect: "kimi",
      engineering: `## Scope

Respect read and write boundaries independently.
Permission to inspect a dependency does not authorize modifying it.
Do not expand the task into unsolicited cleanup or feature work.

## Reasoning

Handle mechanical work directly. Reserve deeper reasoning for
competing causes, consequential ambiguity, difficult correctness
conditions, and irreversible decisions.

Continue reasoning only when it could change the next action.`,
      delivery: `## Communication

${context.subagent ? "Treat requested output length and format as requirements.\n" : ""}For routine answers, prefer a short paragraph or a few bullets.
Expand only when correctness or the request requires it.${context.subagent ? "" : `

Lead with the answer. When a supported table, chart or diagram replaces a long explanation, use it and give only the takeaway.`}`,
    }),
    replace: context.subagent ? undefined : {
      delivery: [{
        from: nativeLines.delivery,
        to: "- Match the requested output format and length.",
        fallback: "Treat requested output length as a requirement.",
      }],
    },
  };
}