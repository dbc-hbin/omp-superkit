import { evalCatalog, type ToolInfo } from "./code-mode";
import { mountedTools } from "./mcp-discovery";
import type { PresetModel } from "./presets";
import { payloadObject, requestLayout, requestToolView } from "./request-tools";

export interface PromptTools {
  readonly enabled: readonly ToolInfo[];
  readonly available: readonly ToolInfo[];
  readonly direct: ReadonlySet<string>;
}

interface CachedPresentation {
  readonly prefix: PromptTools;
  readonly instructions: readonly ToolInfo[];
  readonly declaration?: string;
}

function hasBreakpoint(blocks: unknown): boolean {
  return Array.isArray(blocks) && blocks.some(block => payloadObject(block)?.cache_control != null);
}

function project(view: unknown, api: string, enabled: readonly ToolInfo[]): PromptTools {
  const available = requestToolView(view, api, enabled);
  const direct = mountedTools(enabled).length
    ? requestToolView(view, api, enabled.filter(tool => tool.name !== "eval")) : [];
  return { enabled, available, direct: new Set(direct.map(tool => tool.name)) };
}

// OMP can replay tool changes across turns without changing its cached head.
// Deferred additions and per-request selectors are not a new declaration.
function declaration(tools: unknown): string | undefined {
  if (!Array.isArray(tools) || !tools.length) return;
  return JSON.stringify(tools.flatMap<unknown>(value => {
    const tool = payloadObject(value);
    if (typeof tool?.name !== "string" || tool.defer_loading === true) return [];
    if (tool.name !== "eval" && tool.name !== "_eval") return [tool.name];
    // MCP projection can remove mounted commands from this line on a retry.
    const catalog = evalCatalog(tool.description, tool.input_schema)?.filter(name => !name.startsWith("mcp__"));
    return [[tool.name, tool.input_schema, catalog ?? []]];
  }));
}

// The extension sees the wire declarations, not OMP's internal epoch. Remember
// only their presentation per session and model, never payloads or permissions.
export function createPromptTools() {
  const prefixes = new Map<string, CachedPresentation>();
  let session: string | undefined;
  let host: string | undefined;
  return {
    start(sessionId: string, base: string | undefined) {
      if (session !== sessionId || host !== base) prefixes.clear();
      session = sessionId;
      host = base;
    },
    forRequest(view: unknown, model: PresetModel & { readonly api: string; readonly baseUrl?: string }, enabled: readonly ToolInfo[]) {
      const { api } = model;
      const live = project(view, api, enabled);
      const root = api === "anthropic-messages" ? payloadObject(view) : undefined;
      const layout = root && requestLayout(root, api);
      if (!root || layout?.kind !== "anthropic" ||
          !(root.cache_control || hasBreakpoint(root.system) || hasBreakpoint(root.tools))) {
        return { prefix: live, instructions: live.available, live, cached: false };
      }
      const scope = JSON.stringify([model.provider, model.baseUrl, model.id, root.model]);
      // "any" can call all supplied tools, but OMP can supply a strict subset.
      // Only an automatic choice establishes the cache's full declaration.
      const choice = payloadObject(root.tool_choice)?.type ?? root.tool_choice;
      const forced = choice !== undefined && choice !== "auto";
      const signature = forced ? undefined : declaration(root.tools);
      const previous = prefixes.get(scope);
      // A forced first request commits system before tools. Its conditional
      // instructions must still match the first full request, even if that
      // request reveals a different kernel. Live routes never use this snapshot.
      if (previous && (!signature || !previous.declaration || previous.declaration === signature)) {
        if (signature && !previous.declaration) prefixes.set(scope, { ...previous, declaration: signature });
        return { prefix: previous.prefix, instructions: previous.instructions, live, cached: true };
      }
      const prefix = project({ ...root, messages: [], tool_choice: undefined }, api, enabled);
      const instructions = forced ? enabled : prefix.available;
      // An early tool-free fork must not initialize the main presentation.
      if (forced || signature) prefixes.set(scope, { prefix, instructions, declaration: signature });
      return { prefix, instructions, live, cached: true };
    },
  };
}
