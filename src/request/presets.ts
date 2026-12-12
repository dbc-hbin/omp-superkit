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
    const delegationRule = "A subagent is for a track that runs beside yours and lands the task sooner - a wide investigation across many files, or an implementation unit beyond one coherent edit in files you are not touching; dispatch such tracks together using task's advertised async or blocking contract, each brief naming its output, allowed edit paths, stop condition, and returned evidence.";
    const prompt = [
      surface === "terminal" && !subagent && ROUTING_LINE,
      name === "gpt-6.2" ? gpt62Body(options) : gpt63Body(options),
      !subagent && surface === "app" && APP_UNRUN_CHECK_RULE,
      toolNames.includes("ask") && "The `ask` tool blocks until answered.",
      hasTodo && "Track the separate outcomes of multi-step work as they change. A one-step ask or a question gets no list.",
      !subagent && `Give one short update when creating a multi-task todo list (in that message${surface === "terminal" ? ", after the routing line," : ""} or the next), changing todo phases or plans, encountering a blocker, or delivering the final result of a change. An answer remains an answer even after tool calls.${surface === "terminal" ? " The routing line is not an update." : ""}`,
      !subagent && PROGRESS_REPORT,
      hasTask && `Do short or tightly coupled work and checks on your own changes yourself. ${delegationRule}`,
      hasTodo && TODO_RULE,
      buildExecutionFooter({ ...options, inlineTodo: true }),
    ].filter(Boolean).join("\n\n");
    return { name, prompt };
  }
  // Worker instructions omit parent orchestration; this never changes OMP's exposed tools.
  const selectedTools = options.toolNames.filter(tool => !options.subagent || (tool !== "task" && tool !== "todo"));
  return buildPreset(name, { surface: options.surface, subagent: options.subagent, selectedTools });
}
