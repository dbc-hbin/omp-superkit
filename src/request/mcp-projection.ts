import { adaptResearchRouting, TaskEdits } from "./host";
import { rewritePresetPayload } from "./payload";
import { payloadObject, requestLayout, rewriteArray, rewriteField, visitTools } from "./request-tools";
import type { ToolInfo } from "./code-mode";
import type { PromptTools } from "./prompt-tools";
import { mcpSearch, mountedTools, overview, type Presentation } from "./mcp-discovery";

const row = /^- (?:"[^"\r\n]+" → )?`(mcp__[^`\r\n]+)` — [^\r\n]*(?:\r?\n|$)/gm;
const appendixHeading = "## MCP Tool Commands\n\nRun each as a command with the bash tool.";

// Gemini can carry task help in the native functions namespace instead of a declaration.
function projectTask(runtime: string, edits: TaskEdits, enabled: boolean) {
  const namespace = /^namespace functions \{\r?\n[\s\S]*?^\} \/\/ namespace functions\r?$/m;
  const task = /^\/\/ Spawn `tasks\[\]` concurrently;[^\r\n]*(?:\r?\n\/\/[^\r\n]*)*(?=\r?\ntype task = )/m;
  return runtime.replace(namespace, block => block.replace(task, comments =>
    adaptResearchRouting(comments, edits, enabled)));
}

// Capture generated regions before providers join the host, project files and worker assignments.
function nativeRegions(blocks: readonly string[]) {
  const host = blocks[0] ?? "";
  const runtime = host.match(/\n[⁂§] Runtime\n([\s\S]*?)\n[⁂§] Tool Policy\n/)?.[1] ?? "";
  const inventory = runtime.match(/^(?:# Tool Inventory|namespace functions \{|# Tool Commands)\r?\n[\s\S]*/m)?.[0] ?? "";
  const project = blocks.find(block => block.startsWith("<project-context>\n") && block.includes(appendixHeading));
  const end = project?.lastIndexOf("</project-context>") ?? -1;
  const generated = end < 0 ? "" : project?.slice(end) ?? "";
  const appendix = generated.includes("\n" + appendixHeading) ? generated.split("\n## MCP Server Instructions")[0] : "";
  return { inventory, appendix };
}

function compactNames(text: string, names: ReadonlySet<string>) {
  return text.replace(/^(\/\/ )?Session tool names: ([^\r\n]+)\.$/m, (line, comment: string | undefined, list: string) => {
    const entries = list.split(", ");
    const keep = entries.filter(name => !names.has(name));
    if (entries.length === keep.length) return line;
    const prefix = comment ?? "";
    return `${prefix}Session tool names: ${keep.join(", ")}.\n${prefix}Use mcp_search to find MCP tools.`;
  });
}

// Only exact, previously observed custom messages are eligible. Never search ordinary prose for rows.
function projectNotices(payload: unknown, notices: ReadonlyMap<string, string>) {
  const root = payloadObject(payload);
  if (!root || !notices.size) return payload;
  const replace = (value: unknown) => typeof value === "string" ? notices.get(value) ?? value : value;
  const messages = (items: unknown) => rewriteArray(items, item => {
    const message = payloadObject(item);
    if (!message || (message.role !== "user" && message.role !== "developer" && message.role !== "system")) return item;
    return rewriteField(message, "parts" in message ? "parts" : "content", value => {
      if (typeof value === "string") return replace(value);
      return rewriteArray(value, block => {
        const part = payloadObject(block);
        return part ? rewriteField(part, "text", replace) : block;
      });
    });
  });
  const rewrite = (body: Record<string, unknown>) => {
    for (const key of ["messages", "input", "contents"]) {
      if (Array.isArray(body[key])) return rewriteField(body, key, messages);
    }
    return body;
  };
  const nested = root.request ? "request" : root.commandInput ? "commandInput" : undefined;
  return nested ? rewriteField(root, nested, body => {
    const object = payloadObject(body);
    return object ? rewrite(object) : body;
  }) : rewrite(root);
}

interface Projection {
  readonly api: string;
  readonly host?: { readonly text: string; readonly start: number };
  readonly modelGuidance?: boolean;
  readonly prefix: PromptTools;
  readonly live?: PromptTools;
}

// A provider retry may reuse the previous projection instead of OMP's input.
// Remember only generated fragments for this turn, never a conversation or a payload.
function turnFragments() {
  const inventory = new Map<string, string>();
  const appendix = new Map<string, string>();
  const notices = new Map<string, string>();
  const descriptions = new Map<string, string>();
  return { inventory, appendix, notices, descriptions, tasks: new TaskEdits() };
}

function projectRegion(text: string, history: Map<string, string>, region: { readonly source: string; readonly target: string }) {
  const { source, target } = region;
  if (!source) return text;
  const current = text.includes(source) ? source : [...history.keys()].find(fragment => text.includes(fragment));
  if (!current || current === target) return text;
  if (target !== source) history.set(target, source);
  return text.replace(current, () => target);
}

export function createMcpDiscovery(enabledTools?: () => readonly ToolInfo[]) {
  let regions = nativeRegions([]);
  let history = turnFragments();
  const notices = new Set<string>();
  let presentation: Presentation = { mounted: new Set(), direct: new Set(), namespaces: [] };
  const tool = enabledTools && mcpSearch(enabledTools, () => presentation);

  // Only the runtime following our marked role belongs to the host. Project
  // text after Tool Policy may quote either inventory version verbatim.
  function projectRuntime(text: string, enabled: boolean, target = regions.inventory) {
    const runtime = /<\/omp-model-preset>\s*([⁂§]) Runtime\r?\n[\s\S]*?(?=\r?\n\1 Tool Policy\r?\n)/;
    return text.replace(runtime, region => {
      if (target !== regions.inventory || history.inventory.size) {
        // MCP compaction matches native fragments, not model-specific task help.
        const native = projectTask(region, history.tasks, false);
        region = projectRegion(native, history.inventory, { source: regions.inventory, target });
        if (!enabled) return region;
      }
      return projectTask(region, history.tasks, enabled);
    });
  }

  return {
    tool,
    restoreRuntime(host: string) {
      return projectRuntime(host, false);
    },
    start(blocks: string[], modelGuidance: boolean) {
      regions = nativeRegions(blocks);
      history = turnFragments();
      notices.clear();
      if (modelGuidance) blocks[0] = projectRuntime(blocks[0], true);
    },
    context(messages: readonly Record<string, unknown>[]) {
      notices.clear();
      for (const { role, customType, content } of messages) {
        if (role === "custom" && customType === "tool-command-mount-notice" && typeof content === "string") notices.add(content);
      }
      // Providers can encode a notice and an authored message with the same role.
      // Leave ambiguous copies alone rather than rewriting the user's words.
      if (!notices.size && !history.notices.size) return;
      const preserve = (text: string) => {
        notices.delete(text);
        history.notices.delete(text);
      };
      for (const { role, customType, content } of messages) {
        if (role === "custom" && customType === "tool-command-mount-notice") continue;
        if (typeof content === "string") preserve(content);
        if (Array.isArray(content)) for (const part of content) {
          const text = payloadObject(part)?.text;
          if (typeof text === "string") preserve(text);
        }
      }
    },
    project(payload: unknown, { api, prefix, live = prefix, host, modelGuidance = false }: Projection) {
      if (!tool && !host) return payload;
      const tools = tool && prefix.available.some(t => t.name === tool.name) ? mountedTools(prefix.enabled) : [];
      const names = new Set(tools.map(t => t.name));
      const mounted = new Set<string>();
      const searchable = tool && live.available.some(t => t.name === tool.name);
      const liveNames = new Set(searchable ? mountedTools(live.enabled).map(t => t.name) : []);
      const liveMounted = new Set<string>();
      const namespaces = new Set<string>();
      const collect = (text: string) => {
        // Only a declared prelude paired with its own help link is a candidate.
        for (const match of text.matchAll(/^(?:\/\/ )?- `([a-z0-9_]+)`(?:: [^\r\n]*)? → help:\/\/eval\/\1\r?$/gm)) namespaces.add(match[1]);
      };
      // Cached inventory and Eval descriptions follow the prefix. Search
      // results and mount notices follow the current request's callable routes.
      const reduce = (text: string, notice = false) => text.replace(row, (line, name: string) => {
        const command = liveNames.has(name) && !live.direct.has(name);
        if (command) liveMounted.add(name);
        if (notice && live !== prefix) return command ? "" : line;
        if (!names.has(name) || prefix.direct.has(name)) return line;
        mounted.add(name);
        return "";
      });
      const { appendix, inventory } = regions;
      const commands = inventory.search(/^# Tool Commands\r?$/m);
      const inline = commands < 0 ? inventory : inventory.slice(0, commands);
      collect(inline);
      const original = commands < 0 ? "" : inventory.slice(commands);
      const rest = reduce(original);
      const reduced = reduce(appendix);
      const changes = new Map<string, string>();
      for (const notice of notices) {
        const shorter = reduce(notice, true);
        if (shorter === notice) continue;
        const compact = shorter.replace("Tool command inventory changed.", `Tool command inventory changed. Use mcp_search for current MCP commands. [${changes.size + 1}]`);
        changes.set(notice, compact);
        history.notices.set(compact, notice);
      }
      for (const [compact, original] of history.notices) changes.set(compact, changes.get(original) ?? original);
      const summary = `MCP: ${overview(tools)}. Use mcp_search to find tools.`;
      const nextInventory = compactNames(inline, mounted) + rest + (rest !== original ? "\n" + summary + "\n" : "");
      const nextAppendix = reduced === appendix ? appendix : reduced.replace(/^Additional mounted MCP tools omitted:.*$/m, "") + (nextInventory === inventory ? summary + "\n" : "");
      const projected = rewritePresetPayload(payload, api, text => {
        // Provider text before the selected role may itself quote a complete runtime.
        let result = text;
        if (host && text === host.text) {
          result = text.slice(0, host.start) + projectRuntime(text.slice(host.start), modelGuidance, nextInventory);
          host = undefined;
        }
        return projectRegion(result, history.appendix, { source: appendix, target: nextAppendix });
      }, /^[\s\S]+$/);
      const root = payloadObject(projectNotices(projected, changes));
      const layout = root && requestLayout(root, api);
      if (!root || !layout) return projected;
      const body = visitTools(layout, definition => {
        const text = definition.description;
        if (typeof text !== "string" || !text.startsWith("One cell per call;") || !["eval", "_eval"].includes(definition.name)) return definition;
        const originalText = history.descriptions.get(text) ?? text;
        collect(originalText);
        const description = compactNames(originalText, mounted);
        if (description !== originalText) history.descriptions.set(description, originalText);
        return text === description ? definition : { ...definition, description };
      });
      if (searchable) presentation = { mounted: liveMounted, direct: live.direct, namespaces: [...namespaces] };
      return layout.path ? rewriteField(root, layout.path, () => body) : body;
    },
  };
}
