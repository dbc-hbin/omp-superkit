// SPDX-License-Identifier: MIT
import type { NativeEdits, PresetContext } from "../catalog";

// Exact OMP source lines. Eligibility also requires the native position and
// neighbors checked by the host adapter, never a matching line in user text.
export const nativeLines = {
  engineering: "- Correctness, then maintainability. Delete deadweight; prefer boring, but do not specialize endlessly either.",
  general: "Every turn costs seconds: batch independent reads, searches, and edits into the fewest turns. SHOULD resolve prerequisites, parallelize independent calls. Retry empty/partial/narrow results differently.",
  before_editing: "- Reuse existing patterns; NEVER add a second convention.",
  delivery: "- Match the requested output format.",
} as const;

const obligation = {
  engineering: "- Put correctness first, then maintainability. Remove deadweight and prefer simple solutions over excessive specialization.",
  general: "Batch independent reads, searches and edits into the fewest turns. Resolve prerequisites, parallelize independent calls and change approach on empty, partial or narrow results.",
  before_editing: "- Follow existing patterns without introducing a second convention.",
  delivery: "- Follow the requested output format.",
} as const;

// On an unfamiliar host only the model's own clause may be appended.
export function refine(context: PresetContext, slot: keyof typeof nativeLines, guidance: string): NativeEdits["replace"] {
  if (context.subagent) return;
  return { [slot]: [{ from: nativeLines[slot], to: `${obligation[slot]} ${guidance}`, fallback: guidance }] };
}
