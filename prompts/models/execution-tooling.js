// SPDX-License-Identifier: MIT

export const EXECUTION_ORDER = "Run independent reads, searches, and lookups in parallel. Inspect every tool result. Keep edits, side effects, deploys, approvals, native waits, state-dependent shell calls, and result-dependent calls sequential; inspect each before the next. Preserve live schemas, specialized-tool routing, permissions, and job lifecycles. Keep call identities, failures, tool-reported errors, and missing or truncated results visible in the evidence.";
export const SHELL_STATE = "## OMP shell execution\n\nEach bash call starts in the session working directory. To run elsewhere, put `cd <path> && …` in the same command, quoting the path as needed. Do not rely on a previous `cd`. Sequence bash calls that depend on shell state; overlapping calls do not provide state handoffs. A copy of a busy session shell sees variables, functions and options from the last completed command boundary; changes in the copy do not persist in the original shell.";

export function buildAsyncRules(hasBash, hasTask) {
  return "Use async by default for finite calls that expose it, and keep working on everything that does not need their pending results. If a short required verification is the only work left, run it synchronously and inspect the result before replying."
    + (hasBash ? " For that last check omit `async` (or set it to false) and do not set `notify`. Bash async keeps the command deadline; choose a task-appropriate timeout. Named ready services use the service contract, with no async or timeout parameters." : "")
    + (hasTask ? " Use task's advertised asynchronous, synchronous, or BLOCKING agent contract; never spawn a child just to watch another operation." : "");
}

export function buildPendingResults(hasWait) {
  const delivery = hasWait
    ? "When only pending work remains, follow the native `wait` guidance for this session, including when to end the turn for automatic result delivery."
    : "When only pending work remains, leave it pending for result delivery by the host or parent.";
  return `${delivery} A running required check is not a blocker or a completed verification. Wait for its terminal result and inspect it before giving the final answer. If the host requires ending the turn to receive the result, yield without a final report; any user-visible message at that point is a progress update, not delivery.`;
}

export const TODO_RULE = "Never make a todo-only turn: emit todo in the same response as the next real tool call.";

export function buildExecutionFooter({ toolNames, subagent = false, inlineTodo = false }) {
  const hasBash = toolNames.includes("bash");
  const hasTask = !subagent && toolNames.includes("task");
  return [
    EXECUTION_ORDER,
    !subagent && !inlineTodo && toolNames.includes("todo") && "## OMP todo updates\n\n" + TODO_RULE,
    buildAsyncRules(hasBash, hasTask),
    buildPendingResults(toolNames.includes("wait")) + " With nothing pending and work still open, keep going. Do not poll, sleep, or repeatedly read status while waiting.",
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
