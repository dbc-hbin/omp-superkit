import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import ompSuper from "../../index";
import { renderPreset, type HostPreset } from "../../src/request/presets";
import { nativePrompt } from "../fixtures/shipped-deltas";
import type { SuperContext } from "../../src/workflows/super";
import { superDirective } from "../../src/workflows/super";

type Handler = (event: never, ctx: never) => unknown;
function unexpectedAbort(): never { throw new Error("Unexpected abort during prompt projection"); }

function captureHooks(tools: Pick<Partial<Parameters<typeof ompSuper>[0]>, "getActiveTools" | "getAllTools"> = {}) {
  const handlers = new Map<string, Handler[]>();
  void ompSuper({
    setLabel: () => {}, getCommands: () => [], getActiveTools: () => [], getAllTools: () => [],
    registerCommand: () => {}, sendUserMessage: () => {}, sendMessage: () => {}, registerFlag: () => {},
    getFlag: () => false, appendEntry: () => {},
    on: (event: string, handler: Handler) => { handlers.set(event, [...(handlers.get(event) ?? []), handler]); },
    ...tools,
  });
  return handlers;
}

async function runStartHooks(
  handlers: ReadonlyMap<string, readonly Handler[]>,
  event: { readonly prompt: string; readonly systemPrompt: readonly string[] },
  ctx: unknown,
): Promise<readonly string[]> {
  const hooks = handlers.get("before_agent_start");
  if (!hooks?.length) throw new Error("Expected before_agent_start hooks");
  let blocks = event.systemPrompt;
  for (const hook of hooks) {
    const result: unknown = await Reflect.apply(hook, undefined, [{ ...event, systemPrompt: blocks }, ctx]);
    if (typeof result === "object" && result !== null && "systemPrompt" in result &&
        Array.isArray(result.systemPrompt) && result.systemPrompt.every((block: unknown) => typeof block === "string")) {
      blocks = result.systemPrompt;
    }
  }
  return blocks;
}

const presetTag = (text: string) => `<omp-model-preset>\n${text}\n</omp-model-preset>`;
function markerBodies(text: string): string[] {
  return [...text.matchAll(/<omp-model-preset>\n([\s\S]*?)\n<\/omp-model-preset>/g)].map(match => match[1] ?? "");
}
// These abbreviated templates have no matching native anchor for the
// model-specific clauses. All such clauses must survive as additions.
function expectPresetSections(text: string, base: string, profile: HostPreset | undefined, appliedSlot?: string): void {
  const expected = Object.values(profile?.sections ?? {}).filter(Boolean);
  for (const [slot, group] of Object.entries(profile?.replace ?? {})) {
    if (slot === appliedSlot) continue;
    for (const rule of group) if (rule.fallback) expected.push(rule.fallback);
  }
  expect(markerBodies(text).sort()).toEqual(expected.sort());
  expect(nativePrompt(text)).toBe(nativePrompt(base));
  for (const body of markerBodies(text)) {
    expect(body.trim().length).toBeGreaterThan(0);
    expect(body).not.toContain("<omp-code-mode>");
  }
  const outside = text.replace(/<omp-model-preset>\n[\s\S]*?\n<\/omp-model-preset>/g, "");
  expect(outside.split("<omp-code-mode>").length).toBeLessThanOrEqual(2);
}

test("built-in Kiro only guides callable Eval and leaves the transcript and tool declarations intact", () => {
  const parameters = { type: "object", properties: { language: { const: "js" } } };
  const evalTool = { name: "eval", parameters };
  const readTool = { name: "read" };
  let active = ["eval", "read"];
  const handlers = captureHooks({ getActiveTools: () => active, getAllTools: () => [evalTool, readTool] });
  const ctx = {
    model: { id: "claude-haiku-4.5", provider: "kiro", api: "kiro-api" },
    agent: { kind: "main" }, sessionManager: { getSessionId: () => "local-kiro" },
  };
  const hook = handlers.get("before_provider_request")?.at(-1);
  if (!hook) throw new Error("Expected the provider hook");
  const read = { toolSpecification: { name: "read", inputSchema: { json: { type: "object" } } } };
  const cell = { toolSpecification: { name: "eval", inputSchema: { json: parameters } } };
  const historicalCell = { toolSpecification: { name: "eval", inputSchema: { json: { type: "object", properties: {} } } } };
  const history = [{ userInputMessage: { content: "Original system prompt and first user turn" } }];
  const content = "Do not change this quoted example:\n\n<omp-code-mode>quoted user text</omp-code-mode>";
  const request = (tools: readonly (typeof cell | typeof read)[]) => ({
    conversationState: { history, currentMessage: { userInputMessage: { content, userInputMessageContext: { tools } } } },
  });
  const project = (payload: unknown) => hook({ payload } as never, ctx as never);
  const original = request([read, cell]);
  const projected = project(original) as typeof original;
  const text = projected.conversationState.currentMessage.userInputMessage.content;
  expect(text.slice(0, content.length)).toBe(content);
  expect(text.slice(content.length)).toMatch(/^\n\n<omp-code-mode>[\s\S]+<\/omp-code-mode>$/);
  expect({ ...projected.conversationState.currentMessage.userInputMessage, content }).toEqual(original.conversationState.currentMessage.userInputMessage);
  expect(projected.conversationState.history).toBe(history);
  expect(project(projected)).toBe(projected);

  const missing = request([read]);
  const placeholder = request([read, historicalCell]);
  expect(project(missing)).toBe(missing);
  expect(project(placeholder)).toBe(placeholder);
  active = ["read"];
  expect(project(original)).toBe(original);
});

test("unsupported models emit no preset markers and restore native prompt and tools after supported-model fallback", () => {
  const embed = '  - Picture that exists (file, URL) or a web page to show? `<img src="…" alt="…">` / `<iframe src="…" title="…"></iframe>`, alone on its line; renders inline, a page live or as one screenshot, plus a link.\n    - `src`: an http(s) URL, a data: URI, or a file path relative to the working directory; `<iframe>` takes a URL or a local HTML file.';
  const base = readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8").replace("\n§ Runtime", `\n${embed}\n\n§ Runtime`);
  const nativeTools = ["eval", "todo", "bash"].map(name => ({
    type: "function",
    function: {
      name,
      description: name === "eval" ? [
        "One cell per call; top-level state persists, including across compaction.",
        "For 2+ independent items, use a named `workpool()`; results auto-deliver.",
        "<prelude>", "```",
        "sh(command, cwd?, timeout?); JS: await sh(…) or await sh`cmd ${arg}` — embedded bash engine, runs to completion (never backgrounded)",
        "  returns stdout+stderr; non-zero exit raises ShellError (.exit_code/.exitCode, .output)",
        "  JS interpolations are shell-quoted; starts in the session cwd unless cwd is given",
        "```", "</prelude>",
      ].join("\n")
        : name === "todo" ? "`todo` NEVER takes a turn of its own: emit it in the same response as your next real tool call (parallel tool calls), `init` beside the first read or action, `done`/`start` beside the next action or check. A response whose only call is `todo` wastes a full model round trip.\nTasks identified by verbatim content, NEVER generated IDs (task-1)."
        : "Persistent bash 5.3.\ncwd will reset after each turn, don't rely on cd; `pty` = interactive.",
      parameters: { type: "object", properties: name === "eval" ? { language: { enum: ["py", "js"] } } : { value: { type: "string" } } },
    },
  }));
  const nativeModels = new Set(["unknown-model", "grok-4.5", "gpt-5.4-mini", "gpt-5.5-pro"]);
  for (const initialModel of [...nativeModels, "gpt-6.1-sol", "gpt-6.1-terra", "gemini-3.5-flash"]) {
    let activeTools = ["eval", "todo", "bash"];
    const handlers = captureHooks({ getActiveTools: () => activeTools, getAllTools: () => nativeTools.map(tool => tool.function) });
    const ctx = {
      cwd: ".", mode: "rpc", agent: { kind: "main" },
      sessionManager: { getSessionId: () => "native-fallback", getBranch: () => [] },
      ui: { notify: () => {} }, model: { id: initialModel, api: "openai-completions" },
    };
    let blocks = [base];
    for (const handler of handlers.get("before_agent_start") ?? []) {
      const result = Reflect.apply(handler, undefined, [{ prompt: "ordinary task", systemPrompt: blocks }, ctx]);
      if (typeof result === "object" && result !== null && "systemPrompt" in result && Array.isArray(result.systemPrompt)) blocks = result.systemPrompt;
    }
    if (nativeModels.has(initialModel)) {
      expect(blocks[0]).toBe(base);
      expect(blocks[0]).not.toContain("<omp-model-preset>");
    } else {
      const initial = renderPreset(ctx.model, { surface: "app", toolNames: [] });
      expect(initial).toBeDefined();
      expectPresetSections(blocks[0] ?? "", base, initial);
    }
    expect(blocks[0]).not.toContain("<omp-code-mode>");
    const request = handlers.get("before_provider_request")?.[0];
    if (!request) throw new Error("Expected provider request hook");
    const adaptedTools = nativeTools.map(tool => ({
      ...tool,
      function: {
        ...tool.function,
        description: tool.function.name === "eval"
          ? tool.function.description.replace("For 2+ independent items, use a named `workpool()`; results auto-deliver.", "`workpool()` results auto-deliver.")
          : tool.function.description,
      },
    }));
    let wire: unknown = { messages: [{ role: "system", content: blocks[0] }], tools: nativeTools };
    for (const id of ["unknown-model", "gpt-6.1-sol", "gpt-6.1-terra", "gemini-3.5-flash", "gemini-4-hydrogen-xhigh", ...nativeModels]) {
      ctx.model.id = id;
      const result: unknown = Reflect.apply(request, undefined, [{ payload: wire }, ctx]);
      if (typeof result !== "object" || result === null || !("messages" in result) || !Array.isArray(result.messages) || !("tools" in result)) throw new Error("Expected provider payload");
      const message: unknown = result.messages[0];
      if (typeof message !== "object" || message === null || !("content" in message) || typeof message.content !== "string") throw new Error("Expected system content");
      expect(message.content.split(embed.trimStart())).toHaveLength(2);
      expect(message.content.replace(/<omp-model-preset>\n[\s\S]*?\n<\/omp-model-preset>/g, "").split("<omp-code-mode>")).toHaveLength(2);
      if (nativeModels.has(id)) {
        expect(message.content).not.toContain("<omp-model-preset>");
        expect(message.content).not.toContain("</omp-model-preset>");
        expectPresetSections(message.content, base, undefined);
        expect(result.tools).toEqual(nativeTools);
      } else {
        const profile = renderPreset(ctx.model, { surface: "app", toolNames: activeTools });
        expectPresetSections(message.content, base, profile);
        expect(message.content).not.toMatch(/todo-only turn|todo in the same response/);
        // Deltas append at native section ends in native section order.
        if (!profile) throw new Error(`Missing profile for ${id}`);
        const { sections } = profile;
        const content = message.content;
        const engineeringTag = presetTag(sections.engineering);
        expect(content.indexOf(engineeringTag)).toBeLessThan(content.indexOf("\n§ Runtime\n"));
        const slots = ["general", "exploration", "before_editing", "verify", "delivery"] as const;
        const positions = slots.flatMap(slot => {
          const delta = sections[slot];
          return delta ? [content.indexOf(presetTag(delta))] : [];
        });
        expect(positions).toEqual(positions.slice().sort((a, b) => a - b));
        expect(positions.every(pos => pos >= 0)).toBe(true);
        // Deltas steer usage; helper documentation stays in the native tool.
        expect(message.content).not.toContain("Use `sh()`");
        expect(result.tools).toEqual(adaptedTools);
      }
      wire = result;
    }
    // A tool change must not rewrite native todo mechanics.
    ctx.model.id = "gpt-6.1-terra";
    activeTools = ["bash"];
    const missingCoverage: unknown = Reflect.apply(request, undefined, [{ payload: wire }, ctx]);
    if (typeof missingCoverage !== "object" || missingCoverage === null || !("tools" in missingCoverage)) throw new Error("Expected provider tools");
    expect(missingCoverage.tools).toEqual(adaptedTools);
  }
});

test("provider fallback refreshes the profile even with identical model id and name", () => {
  const handlers = captureHooks();
  const ctx: SuperContext & { mode: "rpc"; model: { id: string; name: string; provider: string; api: string } } = {
    cwd: ".", mode: "rpc", agent: { kind: "main" },
    abort: unexpectedAbort, sessionManager: { getSessionId: () => "profile-test", getBranch: () => [] },
    ui: { notify: message => { throw new Error(message); } },
    model: { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash", provider: "deepseek", api: "openai-completions" },
  };
  const base = "Host\n§ Role\nRole\n§ Runtime\nRuntime\n§ Tool Policy\nPolicy\n# Tool I/O\nTools\n# Delegation\nDelegation\n§ Workflow\nWorkflow";
  let blocks = [base];
  for (const handler of handlers.get("before_agent_start") ?? []) {
    const result = handler({ prompt: "ordinary task", systemPrompt: blocks } as never, ctx as never);
    if (typeof result === "object" && result !== null && "systemPrompt" in result && Array.isArray(result.systemPrompt) && result.systemPrompt.every((block: unknown) => typeof block === "string")) blocks = result.systemPrompt;
  }
  const hook = handlers.get("before_provider_request")?.[0];
  if (!hook) throw new Error("Expected provider hook");
  const initialText = blocks.join("\n");
  let payload = { messages: [{ role: "system", content: initialText }] };
  const contents: string[] = [];
  for (const provider of ["deepseek", "openrouter", "deepseek", "openrouter"]) {
    ctx.model.provider = provider;
    const preset = renderPreset(ctx.model, { surface: "app", toolNames: [] });
    if (!preset) throw new Error(`Expected preset for ${provider}`);
    const result = hook({ payload } as never, ctx as never) as typeof payload;
    const content = result.messages[0]?.content ?? "";
    expect(result).toEqual({ messages: [{ role: "system", content }] });
    expectPresetSections(content, initialText, preset);
    contents.push(content);
    payload = result;
  }
  expect(contents[0]).toBe(contents[2]);
  expect(contents[1]).toBe(contents[3]);
  expect(contents[0]).not.toBe(contents[1]);
});

test("SUPER policy refreshes stale system blocks across model fallback without touching user or tool text", () => {
  const handlers = captureHooks();
  const ctx: SuperContext & { mode: "rpc"; model: { id: string; api: string } } = {
    cwd: ".", mode: "rpc", agent: { kind: "main" },
    abort: unexpectedAbort, sessionManager: { getSessionId: () => "model-fallback", getBranch: () => [] },
    ui: { notify: () => {} }, model: { id: "gpt-6.1-sol", api: "openai-completions" },
  };
  let blocks = ["custom host and project rules"];
  for (const handler of handlers.get("before_agent_start") ?? []) {
    const result = handler({ prompt: "super perform the task", systemPrompt: blocks } as never, ctx as never);
    if (typeof result === "object" && result !== null && "systemPrompt" in result && Array.isArray(result.systemPrompt) && result.systemPrompt.every((block: unknown) => typeof block === "string")) blocks = result.systemPrompt;
  }
  const original = blocks.join("\n");
  const stale = original.replace(superDirective, "previously shipped policy");
  const payload = { messages: [{ role: "system", content: stale }, { role: "user", content: stale }, { role: "tool", content: stale }], tools: [{ type: "function", function: { name: "task", description: "Read-only research MUST use `scout` only when files unknown." } }] };
  const hook = handlers.get("before_provider_request")?.[0];
  if (!hook) throw new Error("Expected provider hook");
  for (const id of ["gpt-6-astra", "gpt-6.1-sol", "gpt-6-astra-fast", "unknown-model"]) {
    ctx.model.id = id;
    expect(hook({ payload } as never, ctx as never)).toEqual({ ...payload, messages: [{ role: "system", content: original }, payload.messages[1], payload.messages[2]] });
  }
});

test("child presets add section deltas while preserving native role, assignment, tools and completion", async () => {
  let activeTools = ["read", "eval"];
  const evalParameters = { type: "object", properties: { language: { enum: ["js"] } } };
  const catalogTools = [{ name: "read" }, { name: "eval", parameters: evalParameters }, { name: "task" }, { name: "ask" }];
  const handlers = captureHooks({ getActiveTools: () => activeTools, getAllTools: () => catalogTools });
  const ctx: SuperContext & { mode: "rpc"; model: { id: string; name: string; provider: string; api: string } } = {
    cwd: ".", mode: "rpc", agent: { kind: "sub" },
    abort: unexpectedAbort, sessionManager: { getSessionId: () => "child-assignment", getBranch: () => [] },
    ui: { notify: () => {} },
    model: { id: "gpt-6.1-terra", name: "GPT 6.1 Terra", provider: "openai", api: "openai-completions" },
  };
  const base = "Host\n§ Role\nOriginal host role\n§ Runtime\nRuntime\n§ Tool Policy\nPolicy\n# Tool I/O\nTools\n# Delegation\nDelegation\n§ Workflow\nChild verification policy";
  const assignment = [base, "<project-context>Keep project rules</project-context>", "§ Role\nRead-only specialist\n§ Context\nChild assignment\n§ Completion\nReturn through host protocol"];
  const blocks = await runStartHooks(handlers, { prompt: "implement the assigned unit", systemPrompt: assignment }, ctx);
  const childOptions = { surface: "app", toolNames: [], subagent: true } as const;
  const initialProfile = renderPreset(ctx.model, childOptions);
  if (!initialProfile) throw new Error("Expected initial child preset");
  const orderedTodos = blocks[1] ?? "";
  expect(orderedTodos).toMatch(/^# User-ordered TODOs\n/);
  expect(blocks.slice(2)).toEqual(assignment.slice(1));
  expect(assignment[0]).toBe(base);
  expect(blocks[0]).toBeDefined();
  const initialText = blocks[0] ?? "";
  expectPresetSections(initialText, base, initialProfile);
  expect(initialProfile.sections.verify).toBeDefined();
  expect(initialProfile.sections.delivery).toBeDefined();
  const user = { role: "user", content: initialText };
  const tools = [{ type: "function", function: { name: "read", parameters: { type: "object" } } }];
  const hook = handlers.get("before_provider_request")?.[0];
  if (!hook) throw new Error("Expected the provider hook");
  for (const id of ["claude-haiku-5.5", "gpt-6.1-terra-fast", "gpt-6.3-astra", "gpt-6.2-astra", "gemini-4", "google/gemini-4-hydrogen", "gemini-4-hydrogen-xhigh", "deepseek-v4.1-flash", "unknown-model", "gpt-6-astra"]) {
    ctx.model.id = id;
    ctx.model.name = id;
    const expected = renderPreset(ctx.model, { ...childOptions, toolNames: ["read"] });
    const payload = { messages: [...blocks.map(content => ({ role: "system", content })), user], tools };
    const updated = hook({ payload } as never, ctx as never) as typeof payload;
    const content = updated.messages[0]?.content ?? "";
    if (id === "unknown-model") {
      expect(expected).toBeUndefined();
      expect(content).not.toContain("<omp-model-preset>");
      expect(content).not.toContain("</omp-model-preset>");
      expect(content).toBe(base);
      expect(content).toContain("Original host role");
    } else {
      if (!expected) throw new Error(`Expected child preset for ${id}`);
      expect(expected.sections.engineering.length).toBeGreaterThan(0);
      expect(expected.sections.verify).toBeDefined();
      expect(expected.sections.delivery).toBeDefined();
      expectPresetSections(content, base, expected);
    }
    expect(updated.messages.slice(1)).toEqual(payload.messages.slice(1));
    expect(updated.messages.at(-1)).toBe(user);
    expect(updated.tools).toBe(tools);
    expect(content).not.toContain("<omp-super-policy>");
    expect(hook({ payload: updated } as never, ctx as never)).toBe(updated);
  }
  // Worker scope remains in force even when the wire exposes task.
  ctx.model.id = "gpt-6-astra";
  ctx.model.name = "GPT 6 Astra";
  const wireTools = ["eval", "task", "read"].map(name => ({
    type: "function", function: { name, parameters: name === "eval" ? evalParameters : { type: "object" }, description: name === "eval" ? "One cell per call;" : name },
  }));
  for (const [active, codeMode, taskCall] of [
    [["read", "eval", "task"], true, true],
    [["eval"], true, false],
    [["read"], false, false],
  ] as const) {
    activeTools = active.slice();
    const currentProfile = renderPreset(ctx.model, { ...childOptions, toolNames: activeTools });
    if (!currentProfile) throw new Error("Expected selected child profile");
    const currentPayload = { messages: blocks.map(content => ({ role: "system", content })), tools: wireTools };
    const refreshed = hook({ payload: currentPayload } as never, ctx as never) as typeof currentPayload;
    const content = refreshed.messages[0]?.content ?? "";
    expectPresetSections(content, blocks[0] ?? base, currentProfile);
    if (codeMode) {
      expect(content).toContain("<omp-code-mode>");
      expect(content.includes("await tool.task(")).toBe(taskCall);
    } else {
      expect(content).not.toContain("<omp-code-mode>");
    }
  }
  activeTools = ["read"];
  const nextBlocks = await runStartHooks(handlers, { prompt: "continue", systemPrompt: assignment }, ctx);
  const nextProfile = renderPreset(ctx.model, childOptions);
  if (!nextProfile) throw new Error("Expected next turn's child preset");
  expectPresetSections(nextBlocks[0] ?? "", base, nextProfile);
  expect(nextBlocks[0]).not.toContain("<omp-code-mode>");
  expect(nextBlocks.slice(1)).toEqual([orderedTodos, ...assignment.slice(1)]);
});

test("custom child prompts and their request payloads remain untouched", () => {
  const handlers = captureHooks({ getActiveTools: () => ["read"], getAllTools: () => [{ name: "read" }] });
  const ctx = {
    cwd: ".", mode: "rpc", agent: { kind: "sub" },
    sessionManager: { getSessionId: () => "custom-child", getBranch: () => [] },
    ui: { notify: () => {} },
    model: { id: "gpt-6-astra", api: "openai-completions" },
  };
  const systemPrompt = ["Custom child system", "Assignment and completion"];
  for (const handler of handlers.get("before_agent_start") ?? []) {
    expect(handler({ prompt: "super inspect", systemPrompt } as never, ctx as never)).toBeUndefined();
  }
  const payload = { messages: systemPrompt.map(content => ({ role: "system", content })) };
  const hook = handlers.get("before_provider_request")?.[0];
  if (!hook) throw new Error("Expected provider hook");
  expect(hook({ payload } as never, ctx as never)).toBe(payload);
});

test("inactive tools mentioned by the host do not enable preset branches", async () => {
  const handlers = captureHooks({ getActiveTools: () => ["read"], getAllTools: () => [{ name: "read" }, { name: "ask" }] });
  const ctx: SuperContext & { mode: "rpc"; model: { id: string; name: string; provider: string; api: string } } = {
    cwd: ".", mode: "rpc", agent: { kind: "main" },
    abort: unexpectedAbort, sessionManager: { getSessionId: () => "tool-availability", getBranch: () => [] },
    ui: { notify: () => {} },
    model: { id: "gpt-6-astra", name: "GPT 6 Astra", provider: "openai", api: "openai-completions" },
  };
  const base = "Host\n§ Role\nRole\n§ Runtime\nRuntime\n§ Tool Policy\nPolicy mentions `ask`\n# Tool I/O\nTools\n# Delegation\nDelegation\n§ Workflow\nWorkflow";
  const blocks = await runStartHooks(handlers, { prompt: "implement this", systemPrompt: [base] }, ctx);
  const text = blocks[0] ?? "";
  const preset = renderPreset(ctx.model, { surface: "app", toolNames: [] });
  expectPresetSections(text, base, preset);
  expect(text).toContain("Policy mentions `ask`");
  expect(text).not.toContain("<omp-code-mode>");
  expect(blocks.join("\n")).not.toContain("through ask when it is available");
});

test("print and json surfaces use app routing without terminal-only preambles", () => {
  for (const mode of ["print", "json"] as const) {
    const handlers = captureHooks();
    const ctx: SuperContext & { mode: typeof mode; model: { id: string; name: string; provider: string; api: string } } = {
      cwd: ".", mode, agent: { kind: "main" },
      abort: unexpectedAbort, sessionManager: { getSessionId: () => `surface-${mode}`, getBranch: () => [] },
      ui: { notify: () => {} },
      model: { id: "gpt-6-astra", name: "GPT 6 Astra", provider: "openai", api: "openai-completions" },
    };
    const base = "Host\n§ Role\nRole\n§ Runtime\nRuntime\n§ Tool Policy\nPolicy\n# Tool I/O\nTools\n# Delegation\nDelegation\n§ Workflow\nWorkflow";
    let blocks = [base];
    for (const handler of handlers.get("before_agent_start") ?? []) {
      const result = handler({ prompt: "implement this", systemPrompt: blocks } as never, ctx as never);
      if (typeof result === "object" && result !== null && "systemPrompt" in result && Array.isArray(result.systemPrompt)) blocks = result.systemPrompt as string[];
    }
    const preset = blocks.join("\n");
    expectPresetSections(blocks[0] ?? "", base, renderPreset(ctx.model, { surface: "app", toolNames: [] }));
    expect(preset).not.toContain("Open every turn with one short routing line");
    expect(preset).not.toContain("I read this as [intent]");
  }
});

test("native prewalk rewriting preserves user and tool content and unsupported profiles", async () => {
  const handlers = captureHooks();
  const ctx = {
    cwd: ".", mode: "rpc", agent: { kind: "main" },
    sessionManager: { getSessionId: () => "prewalk-context", getBranch: () => [] },
    ui: { notify: () => {} }, model: { id: "gpt-6.1-sol", api: "openai-completions" },
  };
  const contextHooks = handlers.get("context");
  if (!contextHooks?.length) throw new Error("Expected context hooks");
  const systemPrompt = [readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8")];
  await runStartHooks(handlers, { prompt: "inspect the task", systemPrompt }, ctx);
  const content = "STOP: In NEXT reply write complete plan. Use todo to capture 5–9 items.";
  const user = { role: "user", content };
  const tool = { role: "toolResult", content };
  const custom = { role: "custom", customType: "user-note", content, display: false };
  const native = { role: "custom", customType: "prewalk-plan", content, display: false };
  const messages = [user, tool, custom, native];
  function applyContext(): unknown[] {
    let current: unknown[] = messages;
    for (const hook of contextHooks ?? []) {
      const result = Reflect.apply(hook, undefined, [{ messages: current }, ctx]);
      if (result && typeof result === "object" && "messages" in result && Array.isArray(result.messages)) current = result.messages;
    }
    return current;
  }
  const projected = applyContext();
  const rewritten = projected[3];
  if (typeof rewritten !== "object" || rewritten === null || !("content" in rewritten) || typeof rewritten.content !== "string") throw new Error("Expected native steering text");
  expect(projected.slice(0, 3)).toEqual([user, tool, custom]);
  expect({ ...rewritten, content }).toEqual(native);
  expect(rewritten.content).toContain("Reuse the approved plan");
  expect(rewritten.content).not.toContain("5–9 items");
  expect(native.content).toBe(content);
  ctx.model.id = "unknown-model";
  expect(applyContext()).toBe(messages);
});

test.each(["kimi-k3.2-flash", "amazon-ergo", "gpt-6.1-sol", "unknown-model"])("native edits survive retries and switches from %s without changing coalesced context", async initial => {
  const formatLine = "- Match the requested output format.";
  const stockDelivery = [
    "- NEVER fabricate output; unobserved claims = `[INFERENCE]`; report only verification you ran.",
    "- Solve the real ask: no symptom fixes (suppressed errors, special-cased input), no defensive code for states that cannot occur (redundant validation, blanket retries, catch-alls).",
    "- Replacing or renaming existing code? Clean cutover: migrate every caller; remove obsolete code, comments, aliases, re-exports; no shims.",
    "- Done = every requested behavior, end to end. NEVER stubs, placeholders, mocks, no-ops, fake fallbacks, `TODO`s, \"follow-up\"/\"MVP\" deferrals, narrowed tests, or silently narrowed scope; shrink only with explicit user approval.",
    "- Blocked only when tools can't reach the info; a failed check is not a blocker. Finish reachable work, then state what's missing and what you tried. NEVER ask for info tools can find.",
    formatLine,
  ];
  const template = readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8");
  const base = template.replace(/<contract>[\s\S]*?<\/contract>/, stockDelivery.join("\n") + "\nUser delivery addition");
  const handlers = captureHooks();
  const ctx = {
    cwd: ".", mode: "rpc", agent: { kind: "main" },
    sessionManager: { getSessionId: () => "native-edits", getBranch: () => [] },
    ui: { notify: unexpectedAbort }, model: { id: initial, api: "openai-completions" },
  };
  const options = { surface: "app", toolNames: [] } as const;
  const correction = renderPreset({ id: "kimi-k3.2-flash" }, options)?.replace?.delivery?.[0];
  if (!correction || correction.to === formatLine) throw new Error("Missing Kimi delivery correction");
  const expected = new Map([
    ["kimi-k3.2-flash", base.replace(formatLine, correction.to)],
    ["amazon-ergo", base.replace("\n" + formatLine, "")],
  ]);
  const [start] = await runStartHooks(handlers, { prompt: "ordinary task", systemPrompt: [base] }, ctx);
  if (!start) throw new Error("Missing turn-start prompt");
  expect(nativePrompt(start)).toBe(expected.get(initial) ?? base);
  const hook = handlers.get("before_provider_request")?.at(-1);
  if (!hook) throw new Error("Missing provider hook");
  const prefix = "Provider identity.\n\n";
  const suffix = "\n\n<project-context>\n" + stockDelivery.join("\n") + "\n" + correction.to + "\n</project-context>";
  const user = { role: "user", content: base };
  let wire = { messages: [{ role: "system", content: prefix + start + suffix }, user] };
  const first = wire.messages[0]?.content;
  for (const id of [initial, "amazon-ergo", "kimi-k3.2-flash", "gpt-6.1-sol", "unknown-model", initial] as const) {
    ctx.model.id = id;
    const send = () => Reflect.apply(hook, undefined, [{ payload: wire }, ctx]);
    const result = send();
    if (!result || typeof result !== "object" || !("messages" in result) || !Array.isArray(result.messages)) throw new Error("Missing wire messages");
    const content: unknown = result.messages[0]?.content;
    if (typeof content !== "string") throw new Error("Missing system prompt");
    expectPresetSections(content, prefix + (expected.get(id) ?? base) + suffix, renderPreset({ id }, options), "delivery");
    expect(result.messages[1]).toBe(user);
    wire = { messages: result.messages };
    expect(send()).toEqual(wire);
  }
  expect(wire.messages[0]?.content).toBe(first);
});
