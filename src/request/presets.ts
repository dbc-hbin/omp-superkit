import { getPresetInstructions, type NativeEdits, type PresetContext, type PresetModel, type PresetSections, resolvePresetName } from "../../prompts/models/catalog";
import { buildExecutionFooter } from "../../prompts/models/shared/execution-tooling.js";
import { join, PROGRESS_REPORT, ROUTING_LINE } from "../../prompts/models/shared/shared-prompt.js";

export interface PresetOptions {
  readonly surface: PresetContext["surface"];
  readonly toolNames: readonly string[];
  readonly subagent?: boolean;
}

export interface HostPreset extends NativeEdits {
  readonly sections: PresetSections;
}

const workerScope = "Follow the assignment, read-only limits and host completion protocol. These methods grant no tools or permissions. Edit, build or run tests only when assigned and permitted. Take decisions requiring user input or approval to the parent, who owns orchestration and user-facing updates.";

export function renderPreset(
  model: PresetModel,
  options: PresetOptions,
): (HostPreset & { readonly name: string }) | undefined {
  const name = resolvePresetName(model);
  if (!name) return undefined;
  const instructions = getPresetInstructions(name);
  if (!instructions) return undefined;
  const subagent = options.subagent === true;
  const claude = name.startsWith("claude-");
  const toolNames = subagent ? options.toolNames.filter(tool => tool !== "task" && tool !== "todo" && tool !== "ask") : options.toolNames;
  // Claude's specialist evidence rules distinguish the requested surface.
  const surface = subagent && !claude ? "app" : options.surface;
  const context = { surface, subagent, toolNames, hasAsk: toolNames.includes("ask") };
  const { append, ...edits } = instructions(context);
  return {
    name,
    ...edits,
    sections: {
      ...append,
      engineering: join(subagent ? workerScope : ROUTING_LINE, append.engineering),
      general: join(append.general, buildExecutionFooter(context)),
      delivery: subagent ? append.delivery : join(append.delivery, PROGRESS_REPORT),
    },
  };
}