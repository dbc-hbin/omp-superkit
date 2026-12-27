// SPDX-License-Identifier: MIT

export const EXECUTION_ORDER = "Run independent reads, searches, and lookups in parallel. Inspect every tool result. Keep edits, side effects, deploys, approvals, native waits, state-dependent shell calls, and result-dependent calls sequential; inspect each before the next. Preserve live schemas, specialized-tool routing, permissions, and job lifecycles. Keep call identities, failures, tool-reported errors, and missing or truncated results visible in the evidence. Never suppress diagnostics, including lint warnings.";
export const SHELL_STATE = "## OMP shell execution\n\nTo work elsewhere, use `cd \"<path>\" && …` in that call. Sequence bash calls that depend on shell state. Overlapping calls inherit variables, functions and options from the last completed command; changes in a copy never propagate back.";

export function buildAsyncRules(hasBash, hasTask) {
  return "Continue independent work."
    + (hasBash ? " Omit `&` and `notify` for foreground checks and `&` for named ready services." : "")
    + (hasTask ? " Use the execution mode advertised by `task`. Never delegate just to watch another operation." : "");
}

export function buildPendingResults(hasWait) {
  const delivery = hasWait
    ? "follow the native `wait` guidance"
    : "await delivery by the host or parent";
  return `When only pending work remains, ${delivery}. If delivery requires ending the turn, yield with at most a progress update, never a final report. Inspect every required result before reporting completion.`;
}

export function buildExecutionFooter({ toolNames, subagent = false }) {
  const hasBash = toolNames.includes("bash");
  const hasTask = !subagent && toolNames.includes("task");
  return [
    EXECUTION_ORDER,
    buildAsyncRules(hasBash, hasTask),
    buildPendingResults(toolNames.includes("wait")),
    hasBash && SHELL_STATE,
    "## Refusals are final\n\nA permission or approval denial, or a refusal by the user, is not a blocker to work around: it is final for what that call was meant to do. Never reach that result with another tool, command, path or host. Continue independent work, then " + (subagent ? "report the refused step to the parent as a blocker" : "report the refused step as final or blocked; ask only if a new material scope decision is required") + ".",
  ].filter(Boolean).join("\n\n");
}

const KIMI_VISUAL_CHECK = "When the result must be seen rather than read - a page, a component, an image, a 3D scene, a layout - make one change, render or screenshot it, look, then make the next; check a 3D scene from several angles and a page at desktop and mobile widths. Compare what you see with the reference or the stated intent, and ask only where two readings of that intent diverge.";

export function buildExecutionToolingSection(options) {
  if (!options.toolNames.includes("eval")) return "";
  const paragraphs = ["Name the intended state before acting; compare returned evidence with it and confirm a mutation changed nothing beyond it."];
  if (!options.subagent) {
    paragraphs.push(options.visualCheck ?? (options.dialect === "claude"
      ? "Result must be SEEN (page, component, image, 3D scene, layout): one change -> render/screenshot -> look -> next. 3D: several angles. Page: desktop + mobile widths. Compare to reference or stated intent; ask only where two readings of intent diverge."
      : KIMI_VISUAL_CHECK));
  }
  const body = paragraphs.join("\n\n");
  return options.dialect === "claude" ? `<execution_tooling>
${body}
</execution_tooling>` : body;
}
export function buildExecutionToolingParagraph(options) {
  const section = buildExecutionToolingSection(options);
  return section ? `${section}

` : "";
}
