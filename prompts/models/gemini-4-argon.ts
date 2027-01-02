// SPDX-License-Identifier: MIT
import type { PresetContext, PresetPlan } from "./catalog";
import { refine } from "./shared/native";

import { APP_UNRUN_CHECK_RULE, UNRUN_CHECK_RULE, baseSections } from "./shared/shared-prompt.js";

const WORKING_THE_TASK = `## Working the Task

Resolve routine, reversible choices from existing decisions. If several choices fit, use the simplest one that follows project conventions.

Stop investigating when the evidence settles the next decision.

If blocked, distinguish independent work from later steps the user ordered after it. Honor requests to pause.`;

const SEARCH_GROUNDING = `## Search Grounding

Use the session date to scope time-sensitive searches. Verify "latest" claims against current sources before answering; stable facts need no freshness search.`;

const SUPER_HANDOFFS = `## SUPER handoffs

When the host has activated a SUPER workflow, follow the installed skill for its plan, verification, and continuation. When a worker reports a result, compare its evidence with the assignment before advancing. If evidence is missing, request the missing observation rather than repeating the entire investigation.`;

export function instructions(context: PresetContext): PresetPlan {
  const question = context.hasAsk ? "Use `ask` for that question." : "Ask one focused question.";
  return {
    replace: refine(context, "delivery", "Lead with the outcome or answer in the user's language, then the evidence that matters."),
    append: baseSections(context, {
      routingLineRule: "If clarifying scope, use plain prose and start any unblocked tool work in the same turn.",
      mainSections: {
        workingTask: WORKING_THE_TASK,
        verification: `## Verification

Reuse passing evidence only while it remains valid for the final state. ${context.surface === "app" ? APP_UNRUN_CHECK_RULE : UNRUN_CHECK_RULE}`,
        style: `## Style

Ask the user only when a material decision or missing input cannot be resolved from available evidence. ${question} Request required approvals through their own host mechanisms; a question or an unanswered form is not a substitute for approval.`,
      },
      errorRule: "Never swallow errors silently. Use the failure to choose a different next step; repeat a transient failure only when the operation is safe to repeat and the cause can clear. Never retry a denial or blindly replay a side effect.",
      exploration: context.toolNames.includes("web_search") && SEARCH_GROUNDING,
      delivery: !context.subagent && SUPER_HANDOFFS,
    }),
  };
}
