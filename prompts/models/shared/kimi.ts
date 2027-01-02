// SPDX-License-Identifier: MIT

import type { PresetContext } from "../catalog";
import { buildExecutionToolingParagraph } from "./execution-tooling.js";
import { APP_UNRUN_CHECK_RULE, buildTestDisciplineSection, editingRule, reviewSections } from "./shared-prompt.js";

const STOP_CONDITION = "Decide the observable finish condition, not a step count. Do not echo prompt scaffolding or add polish after meeting that condition.";

export const KIMI_SCOPE = "Distinguish prerequisites for the requested outcome from appealing follow-ups, such as an unrelated performance improvement.";
export const KIMI_RESULT = "the outcome first, then the evidence needed to act on it. Cut secondary details rather than compressing the answer into cryptic shorthand.";

interface KimiIntentOptions {
  readonly guidance?: string;
  readonly route: string;
  readonly steering: string;
  readonly question: string;
}

export function buildKimiIntent(context: PresetContext, { guidance = "", route, steering, question }: KimiIntentOptions): string {
  if (context.subagent) return `Decide what outcome completes the assignment and raise material ambiguity with the parent.${guidance}`;
  const opening = `${STOP_CONDITION}${guidance}`;
  return `${opening}
Route by true intent, not surface form:
- Explicit answer or investigation requests ("just explain", "investigate only", or "report findings without edits"): read the code and report; no edits. An implementation-intended "look into" or "why is this broken" request includes the smallest complete fix.
${route}

${steering} When the user has already chosen in plain words, execute it without revisiting alternatives they eliminated; those stay closed.

Check for conflicting instructions, missing targets and readings that produce different deliverables. If a material ambiguity survives, do the work common to those readings, then ${question}. **An invented assumption is a defect.**`;
}

export function kimiWorkSections(context: PresetContext): { readonly beforeEditing: string; readonly workingTask: string } {
  const { toolNames, subagent } = context;
  return {
    beforeEditing: `${subagent ? `${editingRule(true)} ` : ""}Validate at system boundaries.${subagent ? "" : " When adding a warranted test, aim for one focused case per distinct behavior at the affected seam, sized like neighboring tests."}`,
    workingTask: `## Working the Task

If a fact appears twice independently or two searches add nothing, identify the unresolved question before searching again. Never invent missing parameters.

${buildExecutionToolingParagraph({ toolNames, dialect: "kimi", subagent })}When you have enough information to act, act: save deep reasoning for where correctness is genuinely at risk - ambiguity, failure, irreversible operations - and handle mechanical or already-specified work directly. Do not re-derive facts already established in the conversation or narrate options you will not pursue; when weighing a choice, give a recommendation.`,
  };
}

export function kimiReviewSections(context: PresetContext): { readonly verify: string; readonly delivery: string } {
  const verification = `## Verification

Reuse a clean validator result until a relevant change invalidates it. Include decisive output for failed tests.${context.surface === "app" ? ` ${APP_UNRUN_CHECK_RULE}` : ""}

${buildTestDisciplineSection()}`;
  return reviewSections(context, verification, `- Never delete or skip failing tests to go green.
- Never silently swallow errors; never shotgun-debug with unrelated edits or blind retries.`);
}
