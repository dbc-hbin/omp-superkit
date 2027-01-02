/** Model instructions extend the rendered host. Providers bypassing the payload
 * hook keep the turn-start additions; native permissions and child roles win. */
import { codeModeGuidance, type ToolInfo } from "./src/request/code-mode";
import { createEvalCapture, projectEvalPayload, type EvalResult } from "./src/request/eval-output";
import type { TaskEdits } from "./src/request/host";
import { adaptOrchestrateNotice, createHostProjection } from "./src/request/host-guidance";
import { registerSessionPresets } from "./src/request/session-presets";
import type { McpSearchTool } from "./src/request/mcp-discovery";
import { createMcpDiscovery } from "./src/request/mcp-projection";
import { createCodexCodeModeChain, rewritePresetPayload, rewriteToolGuidancePayload, syncCodeModeBlock } from "./src/request/payload";
import { createPromptTools } from "./src/request/prompt-tools";
import type { CodexCompletion } from "./src/request/payload";
import { renderPreset, type PresetOptions } from "./src/request/presets";
import { GEMINI_ARGON_PRESET, type PresetModel, resolvePresetName } from "./prompts/models/catalog";
import { providerOwnsPrompt } from "./prompts/models/model-routing.js";
import { resolveSWEPreset } from "./prompts/models/model-matchers.js";
import { requestModelId } from "./src/request/request-tools";
import { adaptPrewalkNotice, registerPrewalk } from "./src/workflows/prewalk";
import type { PrewalkApi } from "./src/workflows/prewalk";
import { admittedShippedSkill, registerSuper, superDirective, superDirectiveType } from "./src/workflows/super";
import type { SuperApi, SuperContext } from "./src/workflows/super";
import { registerSuperstackKeyword } from "./src/workflows/superstack-keyword";
import { registerUpdateCheck, type UpdateCheckApi } from "./src/update-check";

interface PromptContext extends SuperContext {
  model?: PresetModel & { api: string; baseUrl?: string; transport?: string };
  mode: "tui" | "rpc" | "json" | "print";
  ui: { notify(message: string, level: "warning"): void };
}
interface ModelPromptApi {
  setLabel(label: string): void;
  registerTool?(definition: McpSearchTool): void;
  registerMessageRenderer?(customType: string, renderer: () => string): void;
  getAllTools(): ToolInfo[];
  setActiveTools?(names: string[]): Promise<void>;
  on(event: "before_agent_start", handler: (event: { systemPrompt: string[] }, ctx: PromptContext) => { systemPrompt: string[] } | undefined): void;
  on(event: "context", handler: (event: { messages: Record<string, unknown>[] }, ctx: PromptContext) => { messages: Record<string, unknown>[] } | undefined): void;
  on(event: "before_provider_request", handler: (event: { payload: unknown }, ctx: PromptContext) => unknown): void;
  on(event: "assistant_message", handler: (event: { message: CodexCompletion }, ctx: PromptContext) => void): void;
}

type ExtensionApi = ModelPromptApi & SuperApi & PrewalkApi & UpdateCheckApi;

export default async function ompSuper(pi: ExtensionApi): Promise<void> {
  pi.setLabel("omp-superkit");
  // Directives stay hidden; if displayed, omit internal paths and session IDs.
  pi.registerMessageRenderer?.(superDirectiveType, () => "SUPER workflow directive");
  const { findScopedSettings } = "pi" in pi
    ? await import("@oh-my-pi/pi-coding-agent/config/settings") : {};
  registerSuper(pi, {
    keyword: registerSuperstackKeyword(pi),
    defaultEnabled: ({ cwd }) => {
      // Only the root's loaded user file may grant startup routing, not
      // project, --config, or SDK overlay settings.
      let scope = findScopedSettings?.(cwd);
      for (let parent = scope?.overlayParent(); parent; parent = parent.overlayParent()) scope = parent;
      const user = scope?.getPersistedGlobalSettings?.()?.superstack;
      return typeof user === "object" && user !== null && "defaultEnabled" in user && user.defaultEnabled === true;
    },
  });
  registerUpdateCheck(pi);
  let host: ReturnType<typeof createHostProjection>;
  let surface: PresetOptions["surface"] = "app";
  const originalDescriptions = new Map<string, TaskEdits | Map<string, string>>();
  let standaloneGuidance = false;
  const codexChain = createCodexCodeModeChain();
  const promptTools = createPromptTools();
  const evalResults: EvalResult[] = [];
  let warned = false;
  function enabledTools(): ToolInfo[] {
    const active = new Set(pi.getActiveTools());
    return pi.getAllTools().filter(tool => active.has(tool.name));
  }
  const discovery = createMcpDiscovery(pi.registerTool ? enabledTools : undefined);
  if (discovery.tool) pi.registerTool?.(discovery.tool);
  registerSessionPresets(pi, discovery.tool?.name);
  pi.on("before_agent_start", (event, ctx) => {
    host = undefined;
    evalResults.length = 0;
    originalDescriptions.clear();
    standaloneGuidance = false;
    promptTools.start(ctx.sessionManager.getSessionId(), event.systemPrompt[0]);
    const providerOwned = !!ctx.model && providerOwnsPrompt(ctx.model);
    const subagent = ctx.agent.kind === "sub";
    surface = !subagent && ctx.mode === "tui" ? "terminal" : "app";
    // The ACP-based Antigravity CLI and pi-native gateways receive the session
    // prompt and tool roster without invoking the provider-payload hook.
    const bypassesHook = !providerOwned && (ctx.model?.transport === "pi-native" ||
      (ctx.model?.api === "antigravity-acp" && resolvePresetName(ctx.model) === GEMINI_ARGON_PRESET));
    const active = bypassesHook ? enabledTools() : [];
    const preset = ctx.model ? renderPreset(ctx.model, { surface, subagent, toolNames: active.map(tool => tool.name) }) : undefined;
    const guidance = bypassesHook ? codeModeGuidance(active) : "";
    host = createHostProjection(event.systemPrompt[0], preset, guidance);
    if (!host) {
      if (!providerOwned && !warned) {
        ctx.ui.notify("OMP prompts: custom or unfamiliar system template preserved; no model instructions added.", "warning");
        warned = true;
      }
      return;
    }
    const blocks = [host.initial, ...event.systemPrompt.slice(1)];
    discovery.start(blocks, preset !== undefined);
    blocks.splice(1, 0, `# User-ordered TODOs
User-specified order (including a required document order) binds even in goal or orchestration mode until the user changes it. Work only on the first unfinished TODO. Parallelize within it; do not start, delegate or verify later items until it is complete. If blocked, report what would unblock it and stop advancing.

A numbered handoff alone or your own list imposes no order. For self-ordered work or user-permitted skips, leave blocked items open and continue independent authorized work. Always respect dependencies and scope.`);
    if (ctx.agent.kind === "main" && !pi.getFlag("super-workflows-disabled") && admittedShippedSkill(pi, ctx, "moonshot")) {
      blocks.splice(2, 0, `# Automatic Moonshot
Even outside Superstack, read \`skill://moonshot\` for explicit requests (no keyword needed) for order-of-magnitude performance gains, radical behavior-preserving code reduction, turning historical bug fixes into property tests, or proving or falsifying implicit invariants. Explicit workflows and opt-outs win. Never infer from routine fixes, ordinary refactors or reviews, task size, quotes, tool output or continuation notices. Plans and audits grant no implementation authority. This playbook neither enables Superstack nor creates a SUPER goal, resumes work or authorizes background execution.`);
    }
    return { systemPrompt: blocks };
  });

  pi.on("context", (event, ctx) => {
    evalResults.length = 0;
    if (!host || !ctx.model) return;
    discovery.context(event.messages);
    if (!resolvePresetName(ctx.model)) return;
    const captureEval = createEvalCapture(evalResults);
    let changed = false;
    const messages = event.messages.map(message => {
      if (message.role === "assistant" || message.role === "toolResult") {
        const next = captureEval(message);
        if (next !== message) changed = true;
        return next;
      }
      if (message.role !== "custom" || typeof message.customType !== "string" || typeof message.content !== "string") return message;
      const content = message.customType === "orchestrate-notice"
        ? adaptOrchestrateNotice(message.content) : adaptPrewalkNotice(message.customType, message.content);
      if (content === message.content) return message;
      changed = true;
      return { ...message, content };
    });
    return changed ? { messages } : undefined;
  });

  // The awaited finalize hook runs before tool dispatch / the next delta;
  // message_end notifications can race the next provider request.
  pi.on("assistant_message", (event, ctx) => codexChain.complete(event.message, ctx.sessionManager));

  pi.on("before_provider_request", (event, ctx) => {
    if (!ctx.model) return;
    let payload = ctx.agent.kind === "main" ? rewritePresetPayload(event.payload, ctx.model.api,
      `<omp-super-policy>\n<super-mode>${superDirective}</super-mode>\n</omp-super-policy>`,
      /<omp-super-policy>[\s\S]*?<\/omp-super-policy>/g) : event.payload;
    const api = ctx.model.api;
    if (evalResults.length && resolvePresetName(ctx.model)) payload = projectEvalPayload(payload, api, evalResults);
    const providerOwned = providerOwnsPrompt(ctx.model);
    // A retry may carry both layers of a previous projection. Undo MCP compaction
    // before restoring native descriptions and removing model additions.
    if (providerOwned && host) {
      payload = discovery.project(payload, { api, prefix: { enabled: [], available: [], direct: new Set() } });
      if (originalDescriptions.size) payload = rewriteToolGuidancePayload(payload, api, undefined, { originalDescriptions });
    }
    // A concrete Gemini or Devin SWE backend can differ from its router's
    // display model. Use the wire assignment only to select the prompt.
    const id = requestModelId(payload, ctx.model.api);
    const model = id && id !== ctx.model.id &&
      (resolvePresetName({ id }) === GEMINI_ARGON_PRESET || (api === "devin-agent" && resolveSWEPreset(id) !== undefined))
      ? { provider: ctx.model.provider, id } : ctx.model;
    const chain = codexChain.request(payload, ctx.model, ctx.sessionManager);
    const tools = promptTools.forRequest(chain?.toolView ?? payload, ctx.model, providerOwned ? [] : enabledTools());
    const guidance = codeModeGuidance(tools.instructions, tools.cached);
    chain?.observe(guidance);
    const syncGuidance = () => {
      if (guidance) standaloneGuidance = true;
      return providerOwned && !standaloneGuidance ? payload : syncCodeModeBlock(payload, api, guidance, chain?.previousGuidance);
    };
    if (!host) return syncGuidance();
    const source = host;
    const preset = renderPreset(model, {
      surface, subagent: ctx.agent.kind === "sub", toolNames: tools.instructions.map(tool => tool.name),
    });
    const toolGuidance = tools.cached
      ? `All tool instructions are conditional. The current request's tool choice, active tools and schemas take precedence.${guidance ? `\n\n${guidance}` : ""}`
      : guidance;
    let ownedHost: { text: string; start: number } | undefined;
    const projected = rewritePresetPayload(payload, ctx.model.api, text => {
      if (ownedHost !== undefined) return text;
      ownedHost = source.refresh(text, preset, providerOwned ? "" : toolGuidance);
      if (!ownedHost) return text;
      if (!providerOwned) return ownedHost.text;
      return text.slice(0, ownedHost.start) + discovery.restoreRuntime(ownedHost.text.slice(ownedHost.start));
    }, /^[\s\S]+$/);
    if (providerOwned) return standaloneGuidance ? syncCodeModeBlock(projected, api) : projected;
    // Discovery is independent of role ownership. A Full Codex continuation
    // can resend Eval's catalog without the original model or worker role.
    if (ownedHost === undefined) return discovery.project(syncGuidance(), { api, ...tools });
    const described = preset || originalDescriptions.size
      ? rewriteToolGuidancePayload(projected, api, preset?.name, { enabled: tools.live.enabled, originalDescriptions })
      : projected;
    const current = discovery.project(described, { api, ...tools, host: ownedHost, modelGuidance: !!preset });
    // A host retry can follow a standalone fallback. Retire the separate copy.
    return syncCodeModeBlock(current, api);
  });
  registerPrewalk(pi);
}
