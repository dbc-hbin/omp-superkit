// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { FLASH_REASONING, flash } from "./shared/deepseek-v4";
import { refine } from "./shared/native";

export function instructions(context: PresetContext): PresetPlan {
  return {
    replace: refine(context, "engineering", FLASH_REASONING),
    append: flash(context),
  };
}
