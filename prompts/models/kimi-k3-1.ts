// SPDX-License-Identifier: MIT

// Canonical preset for Kimi K3.1.
import type { PresetContext, PresetPlan } from "./catalog";
import { KIMI_RESULT, KIMI_SCOPE, buildKimiIntent, kimiReviewSections, kimiWorkSections } from "./shared/kimi.js";
import { refine } from "./shared/native.js";
import { editingRule, join } from "./shared/shared-prompt.js";

export function instructions(context: PresetContext): PresetPlan {
  const { subagent } = context;
  const intent = buildKimiIntent(context, {
    route: `- Judgment or planning requests: give the assessment or plan without making changes.
- Requested changes, including a refactor or cleanup: implement the authorized scope; diagnose and fix defects at the cause.`,
    steering: "Apply a user correction to the affected work and preserve earlier instructions that still apply.",
    question: "ask the one focused question that unblocks the rest",
  });
  const { beforeEditing, workingTask } = kimiWorkSections(context);
  const review = kimiReviewSections(context);
  const finalReply = subagent
    ? "Write your result for the parent"
    : "Write the final message of a change for a reader who did not see the work";
  const scope = subagent
    ? "Identify which parts of the assignment depend on a blocked step."
    : KIMI_SCOPE;

  return {
    replace: refine(context, "before_editing", editingRule()),
    append: {
      engineering: join(intent, `## Scope\n\n${scope}`),
      exploration: join(
        workingTask,
        "Compare each failed approach with the evidence. After three materially different failures, pause that track, preserve unrelated work, and report what remains blocked.",
      ),
      before_editing: beforeEditing,
      verify: review.verify,
      delivery: join(
        review.delivery,
        !subagent && `Do not reconfirm authorized reversible steps. For a genuine scope decision, ${context.hasAsk ? "use `ask` and act on the answer" : "ask directly and pause the affected work"}. A question is not an approval.`,
        "Context compacts automatically. Give a reason for your judgment rather than inventing objections.",
        `Plain, literal prose; ASCII in files unless the file already uses Unicode. ${finalReply}: ${KIMI_RESULT}`,
      ),
    },
  };
}
