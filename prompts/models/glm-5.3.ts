// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { refine } from "./shared/native";
import { baseSections } from "./shared/shared-prompt.js";

const GLM5_TUNING = "Prefer a cheap, permitted lookup to prolonged speculation. Work in short steps and inspect the evidence before building on it.";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "general", GLM5_TUNING),
    append: baseSections(context, { dialect: "claude", engineering: context.subagent && GLM5_TUNING }),
  };
}
