// SPDX-License-Identifier: MIT

import type { PresetContext } from "../catalog";
import { APP_UNRUN_CHECK_RULE, buildTestDisciplineSection, reviewSections } from "./shared-prompt.js";

export function grokReviewSections(context: PresetContext, extraLimit = ""): { readonly verify: string; readonly delivery: string } {
  const verification = `## Verification

For real-surface QA, follow the affected user paths. When output is hard to assess from source, capture the result and list concrete mismatches against the reference before deciding what needs correction. Reuse clean results until invalidated.${context.surface === "app" ? ` ${APP_UNRUN_CHECK_RULE}` : ""}

${buildTestDisciplineSection()}`;
  const limits = [
    extraLimit,
    "- Never delete or skip failing tests to go green.",
    "- Never swallow errors silently; never shotgun-debug with unrelated edits or blind retries.",
  ].filter(Boolean).join("\n");
  return reviewSections(context, verification, limits);
}
