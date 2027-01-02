// SPDX-License-Identifier: MIT
import type { PresetContext } from "../catalog";
import { APP_UNRUN_CHECK_RULE } from "./shared-prompt.js";

export interface GptRequestExtras {
  readonly unrunChecks: string | false;
  readonly update: string | false;
  readonly task: string | false;
}

export function gptRequestExtras({ surface, subagent, toolNames }: PresetContext): GptRequestExtras {
  const hasTask = !subagent && toolNames.includes("task");
  return {
    unrunChecks: !subagent && surface === "app" && APP_UNRUN_CHECK_RULE,
    update: !subagent && `Tool use alone does not turn an answer into a change report.${toolNames.includes("todo") ? " Explain a plan revision only if it changes the outcome or exposes a blocker, not on every \`todo\` transition." : ""}`,
    task: hasTask && "Require evidence from each `task`.",
  };
}