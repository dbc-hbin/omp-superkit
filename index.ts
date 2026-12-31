/** Model presets replace only OMP's recognized base role. Providers bypassing the
 * payload hook keep the turn-start profile; native permissions and child roles win. */
import { codeModeGuidance, type ToolInfo } from "./src/request/code-mode";
import { createEvalCapture, projectEvalPayload, type EvalResult } from "./src/request/eval-output";
import { PRESET_REGION, hasHostRuntime, nativeFallbackBehavior, replaceHostBehavior, type TaskEdits } from "./src/request/host";
import { adaptOrchestrateNotice, projectHostGuidance } from "./src/request/host-guidance";
import { registerSessionPresets } from "./src/request/session-presets";
import type { McpSearchTool } from "./src/request/mcp-discovery";
import { createMcpDiscovery } from "./src/request/mcp-projection";
import { createCodexCodeModeChain, rewritePresetPayload, rewriteToolGuidancePayload, syncCodeModeBlock } from "./src/request/payload";
import { createPromptTools } from "./src/request/prompt-tools";
import type { CodexCompletion } from "./src/request/payload";
import { renderPreset } from "./src/request/presets";
import { GEMINI_ARGON_PRESET, resolvePresetName } from "./prompts/models/catalog.js";
import { providerOwnsPrompt } from "./prompts/models/model-routing.js";
import { resolveSWEPreset } from "./prompts/models/model-matchers.js";
import { requestModelId } from "./src/request/request-tools";
import type { PresetModel, PresetOptions } from "./src/request/presets";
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

function markPreset(prompt: string, subagent: boolean, guidance: string): string {
  const opening = subagent ? "You are a subagent, not the main agent.\n\n" : "";
  const scope = subagent
    ? "\n\n## Delegated execution\n\nApply these methods within your assignment. Host specialist role, tool limits, shared context, task, cooperation and completion/output rules override this preset. It grants no tools or permissions. Honor read-only and no-edit limits. Leave orchestration, user-facing routing, progress and todos to the parent. Respect verification limits, including any ban on builds, tests or formatters. Return evidence and unrun checks to the parent via the host's child completion protocol; use yield only when provided."
    : "";
  return `<omp-model-preset>\n${opening}${prompt}${guidance ? `\n\n${guidance}` : ""}${scope}\n</omp-model-preset>`;
}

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
  let originalHost: { text: string; behavior: string; modelGuidance: boolean; nativeEmitted: boolean } | undefined;
  const originalDescriptions = new Map<string, TaskEdits | Map<string, string>>();
  let standaloneGuidance = false;
  let options: PresetOptions = { surface: "terminal", toolNames: [] };
  const profiles = new Map<string, { prompt: string; modelGuidance: boolean }>();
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
  function profileKey(model: PresetModel, toolNames: string[], guidance: string): string {
    return JSON.stringify([model.provider, model.id, model.name, model.identity, toolNames, guidance]);
  }

  pi.on("before_agent_start", (event, ctx) => {
    originalHost = undefined;
    evalResults.length = 0;
    originalDescriptions.clear();
    standaloneGuidance = false;
    profiles.clear();
    promptTools.start(ctx.sessionManager.getSessionId(), event.systemPrompt[0]);
    options = {
      // print/json are non-interactive machine/app surfaces: terminal routing
      // lines would become user-visible output. Only the TUI gets terminal
      // routing instructions.
      surface: ctx.agent.kind === "main" && ctx.mode === "tui" ? "terminal" : "app",
      subagent: ctx.agent.kind === "sub",
      // OMP also reuses this base for tool-free side turns that bypass the
      // provider hook and to replay a severed Codex chain. Prefer capability-
      // dependent instructions on the wire when the transport exposes it.
      toolNames: [],
    };
    const providerOwned = !!ctx.model && providerOwnsPrompt(ctx.model);
    const preset = ctx.model ? renderPreset(ctx.model, options) : undefined;
    // Only the base role is replaced. OMP appends the child's specialist role,
    // assignment and completion contract in later blocks, which remain intact.
    // The ACP-based Antigravity CLI and pi-native gateways receive the session
    // prompt and tool roster without invoking the provider-payload hook.
    const bypassesHook = !providerOwned && (ctx.model?.transport === "pi-native" ||
      (ctx.model?.api === "antigravity-acp" && preset?.name === GEMINI_ARGON_PRESET));
    const codeMode = bypassesHook ? codeModeGuidance(enabledTools(), preset?.name) : "";
    const guidance = codeMode && `Use the following guidance only when the current request exposes a callable Eval tool. Without Eval, use the advertised native routes.\n\n${codeMode}`;
    const marked = markPreset(preset?.prompt ?? "", ctx.agent.kind === "sub", guidance);
    const result = replaceHostBehavior(event.systemPrompt, marked);
    if (!result) {
      if (!providerOwned && !warned) {
        ctx.ui.notify("OMP prompts: custom or unfamiliar system template preserved; model preset replacement not applied.", "warning");
        warned = true;
      }
      return;
    }
    const { originalBehavior } = result;
    if (preset && ctx.model && !guidance) profiles.set(profileKey(ctx.model, options.toolNames, ""), { prompt: marked, modelGuidance: true });
    if (!preset) result.blocks[0] = result.blocks[0].replace(marked, () => markPreset(nativeFallbackBehavior(result.originalBehavior), ctx.agent.kind === "sub", guidance));
    // Keep the marked template private in case a later request switches models.
    originalHost = { text: result.blocks[0], behavior: originalBehavior, modelGuidance: preset !== undefined, nativeEmitted: providerOwned };
    result.blocks[0] = providerOwned ? event.systemPrompt[0]
      : projectHostGuidance(originalHost.text, originalHost.text, originalHost.modelGuidance, originalBehavior, null);
    discovery.start(result.blocks, !providerOwned && originalHost.modelGuidance);
    result.blocks.splice(1, 0, `# User-ordered TODOs
User-specified order (including a required document order) binds even in goal or orchestration mode until the user changes it. Work only on the first unfinished TODO. Parallelize within it; do not start, delegate or verify later items until it is complete. If blocked, report what would unblock it and stop advancing.

A numbered handoff alone or your own list imposes no order. For self-ordered work or user-permitted skips, leave blocked items open and continue independent authorized work. Always respect dependencies and scope.`);
    if (ctx.agent.kind === "main" && !pi.getFlag("super-workflows-disabled") && admittedShippedSkill(pi, ctx, "moonshot")) {
      result.blocks.splice(2, 0, `# Automatic Moonshot
Even outside Superstack, read \`skill://moonshot\` for explicit requests (no keyword needed) for order-of-magnitude performance gains, radical behavior-preserving code reduction, turning historical bug fixes into property tests, or proving or falsifying implicit invariants. Explicit workflows and opt-outs win. Never infer from routine fixes, ordinary refactors or reviews, task size, quotes, tool output or continuation notices. Plans and audits grant no implementation authority. This playbook neither enables Superstack nor creates a SUPER goal, resumes work or authorizes background execution.`);
    }
    return { systemPrompt: result.blocks };
  });

  pi.on("context", (event, ctx) => {
    evalResults.length = 0;
    if (originalHost === undefined || !ctx.model) return;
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
    // before looking up the native descriptions and removing the marked role.
    if (providerOwned && originalHost) {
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
    const guidance = codeModeGuidance(tools.instructions, resolvePresetName(model), tools.cached);
    chain?.observe(guidance);
    const syncGuidance = () => {
      if (guidance) standaloneGuidance = true;
      return providerOwned && !standaloneGuidance ? payload : syncCodeModeBlock(payload, api, guidance, chain?.previousGuidance);
    };
    if (!originalHost) return syncGuidance();
    const source = originalHost;
    const { text: host, modelGuidance: initialGuidance, behavior } = source;
    const requestOptions = { ...options, toolNames: tools.instructions.map(tool => tool.name) };
    const toolGuidance = tools.cached
      ? `All tool instructions are conditional. The current request's tool choice, active tools and schemas take precedence.${guidance ? `\n\n${guidance}` : ""}`
      : guidance;
    const key = profileKey(model, requestOptions.toolNames, toolGuidance);
    let replacement = profiles.get(key);
    if (replacement === undefined) {
      const preset = renderPreset(model, requestOptions);
      replacement = { prompt: markPreset(preset?.prompt ?? nativeFallbackBehavior(behavior), ctx.agent.kind === "sub", toolGuidance), modelGuidance: preset !== undefined };
      profiles.set(key, replacement);
    }
    const opening = host.slice(0, host.indexOf("<omp-model-preset>"));
    const { prompt, modelGuidance } = replacement;
    let ownedHost: { text: string; start: number } | undefined;
    function projectRole(prefix: string, after: string, previous: string | null) {
      let body = projectHostGuidance(opening + prompt + after, host, modelGuidance, behavior, previous);
      if (providerOwned) {
        body = discovery.restoreRuntime(body).replace(prompt + "\n", () => behavior);
        source.nativeEmitted = true;
      }
      ownedHost = { text: prefix + body, start: prefix.length };
      return ownedHost.text;
    }
    const projected = rewritePresetPayload(payload, ctx.model.api, text => {
      if (ownedHost !== undefined) return text;
      // Only reclaim an unmarked role that we emitted, never a custom or revived
      // prompt. The runtime/tool inventory may have changed since turn start.
      if (!providerOwned && source.nativeEmitted) {
        const nativeRole = opening + behavior;
        for (let start = text.indexOf(nativeRole); start >= 0; start = text.indexOf(nativeRole, start + 1)) {
          const prefix = text.slice(0, start);
          if (prefix && !/\r?\n\r?\n$/.test(prefix)) continue;
          const after = text.slice(start + nativeRole.length);
          if (hasHostRuntime(after)) return projectRole(prefix, "\n" + after, null);
        }
      }
      for (const role of text.matchAll(PRESET_REGION)) {
        const start = role.index - opening.length;
        if (start < 0 || !text.startsWith(opening, start)) continue;
        // A provider may join its own system block before the native host
        // block. A quoted marker in the middle of an instruction is not ours.
        const prefix = text.slice(0, start);
        if (prefix && !/\r?\n\r?\n$/.test(prefix)) continue;
        const after = text.slice(role.index + role[0].length);
        if (!hasHostRuntime(after)) continue;
        // An example can have the same delimiters and paragraph boundary as a
        // real role. Only a profile emitted in this turn owns a runtime.
        const previous = host.startsWith(role[0], opening.length) ? initialGuidance
          : [...profiles.values()].find(profile => profile.prompt === role[0])?.modelGuidance;
        if (previous === undefined) continue;
        return projectRole(prefix, after, previous ? role[1] : null);
      }
      return text;
    }, /^[\s\S]+$/);
    if (providerOwned) return standaloneGuidance ? syncCodeModeBlock(projected, api) : projected;
    // Discovery is independent of role ownership. A Full Codex continuation
    // can resend Eval's catalog without the original model or worker role.
    if (ownedHost === undefined) return discovery.project(syncGuidance(), { api, ...tools });
    const described = modelGuidance || originalDescriptions.size
      ? rewriteToolGuidancePayload(projected, api, modelGuidance ? prompt : undefined, { enabled: tools.live.enabled, originalDescriptions })
      : projected;
    const current = discovery.project(described, { api, ...tools, host: ownedHost, modelGuidance });
    // A retry can restore the marked role after a standalone fallback. The
    // role now owns the guidance, so retire any separate live copy.
    return syncCodeModeBlock(current, api);
  });
  registerPrewalk(pi);
}
