// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { deepseek } from "./shared/deepseek-v4";
import { refine } from "./shared/native";

export function instructions(context: PresetContext): PresetPlan {
  const reasoning = "Decide routine classification, file edits, and lookups directly. Reserve full reasoning depth for hard design and debugging work.";
  return {
    replace: refine(context, "engineering", reasoning),
    append: deepseek(context, reasoning,
      "Aim extended reasoning at the problem - the code, the design, the failure - and end it in an action. When reasoning stalls on a missing fact, stop deliberating and fetch the fact; a cheap read beats a long internal debate. Deliver a conclusion and a recommendation, not a survey of options.",
    ),
  };
}
