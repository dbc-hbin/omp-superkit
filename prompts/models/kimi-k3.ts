// SPDX-License-Identifier: MIT

// Canonical preset for Kimi K3 (base IDs, capacity/date-decorated K3 and `k3`
// aliases). Also shared by SWE-2 (`medium`/`high`/`max`) and SWE-2.1 (including
// Devin high-lightning and Ultrafast labels), which resolveSWEPreset maps here.
import type { PresetContext, PresetPlan } from "./catalog";
import { KIMI_RESULT, KIMI_SCOPE, buildKimiIntent, kimiReviewSections, kimiWorkSections } from "./shared/kimi.js";
import { refine } from "./shared/native.js";
import { editingRule, join } from "./shared/shared-prompt.js";

export function instructions(context: PresetContext): PresetPlan {
  const { subagent, toolNames } = context;
  const intent = buildKimiIntent(context, {
    guidance: !toolNames.some(name => name === "grep" || name === "glob") ? ""
      : toolNames.some(name => name === "find" || name === "lsp" || name.startsWith("lsp_"))
        ? " Never mention a tool this turn does not have."
        : " Prefer the available search tools for symbols, files and patterns; never mention unavailable tools.",
    route: `- Judgment-only asks (what do you think, review): assess without edits. Requested refactoring, improvements, or cleanup: assess and make the smallest complete in-scope change; ask only for material ambiguity or required authorization.
- Change asks (implement, add, fix this error): build, or diagnose and fix at the cause.`,
    steering: "Use the latest user message, including queued steering, to resolve conflicts. Update only the affected parts of the plan and keep earlier instructions that still apply.",
    question: `state your best reading and ask the one specific question that unblocks the rest, ${context.hasAsk ? "through `ask`" : "with a direct question"}`,
  });
  const { beforeEditing, workingTask } = kimiWorkSections(context);
  const scope = subagent
    ? "Identify which parts of the assignment depend on a blocked step."
    : KIMI_SCOPE;
  const review = kimiReviewSections(context);
  const recovery = subagent
    ? "If an approach fails, try a materially different one within the assignment. If three such approaches fail on one blocker, stop that track and tell the parent what failed and what would unblock it."
    : "When an approach fails, use what it ruled out to choose a materially different one; after three different approaches fail for the same blocker, stop that blocked track, undo only your own failed-attempt edits while preserving all user and sibling changes, and finish independent in-scope work. Report what you tried and the missing prerequisite; ask one precise question only when the user can resolve it.";

  return {
    replace: refine(context, "before_editing", editingRule()),
    append: {
      engineering: join(intent, `## Scope\n\n${scope}`),
      exploration: join(workingTask, recovery),
      before_editing: beforeEditing,
      verify: review.verify,
      delivery: join(
        review.delivery,
        !subagent && "Do not seek reconfirmation of reversible steps already covered by the request. Distinguish a scope question from required approval.",
        `Context compacts automatically. Give reasons for disagreement without moralizing. ${subagent ? "Match the parent's tone." : "Match the user's tone."}`,
        `Plain, literal prose; ASCII in files unless the file already uses Unicode. ${subagent ? "Lead with the outcome and the evidence the parent needs to act on it." : `Write the final message of a change for a reader who did not see the work: ${KIMI_RESULT}`}`,
      ),
    },
  };
}
