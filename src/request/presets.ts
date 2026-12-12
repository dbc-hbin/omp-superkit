import { buildPreset, resolvePresetName } from "../../prompts/models/catalog.js";
import { buildExecutionFooter, TODO_RULE } from "../../prompts/models/execution-tooling.js";
import { gpt62Body } from "../../prompts/models/gpt-6.2";
import { gpt63Body } from "../../prompts/models/gpt-6.3";
import { APP_UNRUN_CHECK_RULE, PROGRESS_REPORT, ROUTING_LINE } from "../../prompts/models/shared-prompt.js";

export interface PresetModel {
  readonly id: string;
  readonly name?: string;
  readonly provider?: string;
  readonly identity?: { readonly class?: string; readonly logicalId?: string };
}
export interface PresetOptions { surface: "terminal" | "app"; toolNames: string[]; subagent?: boolean }

export function renderPreset(model: PresetModel, options: PresetOptions): { name: string; prompt: string } | undefined {
  const name = resolvePresetName(model);
  if (!name) return undefined;
  if (name === "gpt-6.2" || name === "gpt-6.3-astra") {
    const { surface, subagent, toolNames } = options;
    const hasTask = !subagent && toolNames.includes("task");
    const hasTodo = !subagent && toolNames.includes("todo");
    const todoUpdate = surface === "terminal" ? "after the opening line or in the next message" : "in that message or the next";
    const prompt = [
      surface === "terminal" && !subagent && ROUTING_LINE,
      name === "gpt-6.2" ? gpt62Body(options) : gpt63Body(options),
      !subagent && surface === "app" && APP_UNRUN_CHECK_RULE,
      hasTodo && `Track multi-step outcomes in \`todo\`; move each the instant its state changes. A one-step ask or a question gets no list. ${TODO_RULE}`,
      !subagent && `Give one update when ${hasTodo ? `creating a multi-task list (${todoUpdate}), changing phases, ` : ""}revising the plan, hitting a blocker or delivering a change.${surface === "terminal" ? " The opening line is not an update." : ""} Tool use alone does not turn an answer into a change. ${PROGRESS_REPORT}`,
      hasTask && "Handle short or tightly coupled work yourself and verify your own changes. Delegate independent tracks together only when parallel work finishes sooner: broad investigations or substantial edits. Keep each worker's edits in files neither you nor other workers will edit. Specify each output, allowed paths, stop condition and evidence.",
      buildExecutionFooter({ ...options, inlineTodo: true }),
    ].filter(Boolean).join("\n\n");
    return { name, prompt };
  }
  // Worker instructions omit parent orchestration; this never changes OMP's exposed tools.
  const selectedTools = options.toolNames.filter(tool => !options.subagent || (tool !== "task" && tool !== "todo"));
  return buildPreset(name, { surface: options.surface, subagent: options.subagent, selectedTools });
}
