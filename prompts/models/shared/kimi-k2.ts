// SPDX-License-Identifier: MIT
import type { PresetContext, PresetSections } from "../catalog";
import { baseSections } from "./shared-prompt.js";

export const K2_BREVITY = "Write lean - do not re-derive what you already established this turn.";

function buildKimiK2CodeTuning({ subagent }: PresetContext) {
  const confirmation = subagent ? K2_BREVITY : "On follow-ups, act on the user's settled choice without re-litigating eliminated alternatives.";
  return `Read the ${subagent ? "assignment" : "request"} for its outcome, decide one path, and act; reopen a settled choice only when new evidence or instructions contradict it. Act directly on mechanical or already-specified work, and save deep reasoning for where correctness is genuinely at risk - ambiguity, failure, irreversible operations. ${subagent ? "Claim only what your assigned checks establish." : "None of this lowers the bar on verification: confirm behavior before you claim something is done."}

${confirmation}`;
}

export function kimiK2(context: PresetContext): PresetSections {
  return baseSections(context, { dialect: "kimi", engineering: buildKimiK2CodeTuning(context) });
}
