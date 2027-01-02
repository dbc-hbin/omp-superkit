// SPDX-License-Identifier: MIT

const EXECUTION_ORDER = "Keep each result tied to its call, including tool-reported errors, lint warnings and missing or truncated output. Inspect a mutation's result before any dependent side effect.";
const SHELL_STATE = "Overlapping shell calls inherit state from the last completed command; changes in a copy never propagate back. Sequence calls that depend on shell state.";

function buildPendingResults(hasWait) {
  const delivery = hasWait
    ? "follow the native `wait` guidance"
    : "await delivery by the host or parent";
  return `When only pending work remains, ${delivery}. If delivery requires ending the turn, distinguish yielding for results from reporting completion.`;
}

export function buildExecutionFooter({ toolNames, subagent = false }) {
  const hasBash = toolNames.includes("bash");
  const hasTask = !subagent && toolNames.includes("task");
  return [
    EXECUTION_ORDER,
    hasBash && "Omit `&` and `notify` for foreground checks and `&` for named ready services.",
    hasTask && "Never delegate just to watch another operation.",
    buildPendingResults(toolNames.includes("wait")),
    hasBash && SHELL_STATE,
    "A permission denial or user refusal applies to the intended outcome across tools, commands, paths and hosts. " + (subagent ? "Report the denied step to the parent." : "Reopen only a materially new scope decision, not the refused step."),
  ].filter(Boolean).join("\n\n");
}

const KIMI_VISUAL_CHECK = "For visual QA, compare the rendered result to the reference or stated intent. Check a 3D scene from several angles and a page at desktop and mobile widths. Ask only if two plausible readings would change the result.";

export function buildExecutionToolingSection(options) {
  if (!options.toolNames.includes("eval")) return "";
  const paragraphs = ["Track the intended state internally; compare returned evidence with it for unintended changes."];
  if (!options.subagent) {
    paragraphs.push(options.visualCheck ?? (options.dialect === "claude"
      ? "Visual QA: 3D from several angles; pages at desktop and mobile widths. Compare to reference or stated intent; ask only where plausible readings diverge."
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
