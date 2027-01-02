// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { K2_BREVITY, kimiK2 } from "./shared/kimi-k2";
import { refine } from "./shared/native";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "delivery", K2_BREVITY),
    append: kimiK2(context),
  };
}
