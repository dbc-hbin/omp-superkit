import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import install from "../../index";
import { adaptResearchRouting } from "../../src/request/host";
import { renderPreset } from "../../src/request/presets";
import { nativePrompt } from "../fixtures/shipped-deltas";

const native = readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8");
const schema = { type: "object", properties: { language: { enum: ["js", "py"] } } };
const defs = ["eval", "task", "bash"].map(name => ({ name, description: name, parameters: schema }));
const tools = defs.map(tool => ({ name: `_${tool.name}`, input_schema: tool.parameters, description: tool.description }));
const claude = { id: "claude-sonnet-5-5", api: "anthropic-messages" };
const codeMarker = "<omp-code-mode>";
const presetTag = (text: string) => `<omp-model-preset>\n${text}\n</omp-model-preset>`;
const activeNames = defs.map(tool => tool.name);
function presetTexts(id: string, toolNames = activeNames): string[] {
  const preset = renderPreset({ id }, { surface: "app", toolNames });
  if (!preset) throw new Error(`Expected preset for ${id}`);
  return Object.values(preset.sections).filter((text): text is string => Boolean(text));
}
function expectNativeSections(text: string, base = native): void {
  expect(nativePrompt(text)).toBe(base);
}
function expectCodeModeOutsidePresets(text: string, present: boolean): void {
  for (const match of text.matchAll(/<omp-model-preset>\n[\s\S]*?\n<\/omp-model-preset>/g)) {
    expect(match[0]).not.toContain(codeMarker);
  }
  const outside = text.replace(/<omp-model-preset>\n[\s\S]*?\n<\/omp-model-preset>/g, "");
  expect(outside.split(codeMarker)).toHaveLength(present ? 2 : 1);
}

function session(base: string, { subagent = false, model = claude, active = defs.map(tool => tool.name) } = {}) {
  type Handler = (event: never, ctx: never) => unknown;
  const handlers = new Map<string, Handler[]>();
  install({
    setLabel() {}, getCommands: () => [], registerCommand() {}, registerFlag() {}, sendUserMessage() {}, sendMessage() {}, appendEntry() {}, getFlag: () => false,
    getActiveTools: () => active, getAllTools: () => defs,
    on: (key: string, handler: Handler) => { handlers.set(key, [...handlers.get(key) ?? [], handler]); },
  });
  const ctx = { cwd: ".", mode: "rpc", model, agent: { kind: subagent ? "sub" : "main" },
    ui: { notify() {} }, sessionManager: { getSessionId: () => "request-test", getBranch: () => [] } };
  let blocks = [base];
  for (const hook of handlers.get("before_agent_start") ?? []) {
    const next: unknown = Reflect.apply(hook, undefined, [{ prompt: "inspect", systemPrompt: blocks }, ctx]);
    if (next && typeof next === "object" && "systemPrompt" in next && Array.isArray(next.systemPrompt)) blocks = next.systemPrompt;
  }
  return {
    blocks,
    request(payload: unknown, requestModel = model): unknown {
      for (const hook of handlers.get("before_provider_request") ?? []) {
        payload = Reflect.apply(hook, undefined, [{ payload }, { ...ctx, model: requestModel }]) ?? payload;
      }
      return payload;
    },
  };
}

test("a tool-free side turn drops eval guidance without changing the next ordinary turn", () => {
  const s = session(native);
  const system = s.blocks.map(text => ({ type: "text", text }));
  expect(system[0]?.text).not.toContain(codeMarker);
  expectNativeSections(system[0]?.text ?? "");
  const input = { system, tools, messages: [] };
  const previous = s.request(input) as typeof input;
  expect(previous.system[0]?.text).toContain(codeMarker);
  expectCodeModeOutsidePresets(previous.system[0]?.text ?? "", true);
  expectNativeSections(previous.system[0]?.text ?? "");
  for (const text of presetTexts(claude.id)) expect(previous.system[0]?.text).toContain(presetTag(text));
  for (const restriction of [{ tools: [] }, { tool_choice: { type: "none" } }, { tool_choice: { type: "tool", name: "_bash" } }]) {
    const restricted = { ...input, system: previous.system, ...restriction };
    const result = s.request(restricted) as typeof restricted;
    expect(JSON.stringify(result)).not.toContain(codeMarker);
    expect(result.system[0]?.text).toContain("<omp-model-preset>");
    expectNativeSections(result.system[0]?.text ?? "");
    expect(result).toHaveProperty("tools", restricted.tools);
  }
  expect(s.request(input)).toEqual(previous);
});

test("removing the direct task declaration on a retry leaves Eval worker guidance unchanged", () => {
  const s = session(native);
  const catalog = { name: "_eval", input_schema: schema, description: "One cell per call;\nSession tool names: task." };
  const request = { system: s.blocks[0], messages: [], tools: [catalog, ...tools.filter(tool => tool.name === "_task")] };
  const first = s.request(request) as typeof request;
  const retry = s.request({ ...request, tools: [catalog] });
  expect(first.system).toContain("await tool.task(");
  expectCodeModeOutsidePresets(first.system, true);
  for (const text of presetTexts(claude.id, ["eval", "task"])) expect(first.system).toContain(presetTag(text));
  expect(retry).toEqual({ ...first, tools: [catalog] });
});

test("a host without a delegation block keeps its native selection rule in task help", () => {
  const nativeWithoutDelegation = native.replace(/\n# Delegation\n[\s\S]*?(?=\n§ Workflow\n)/, "\n");
  const s = session(nativeWithoutDelegation);
  const task = { name: "_task", input_schema: schema, description: "Read-only research MUST use `scout` only when files unknown." };
  const request = { system: s.blocks[0], tools: [task], messages: [{ role: "user", content: task.description }] };
  const result = s.request(request);
  expect(result).toHaveProperty("system", expect.not.stringContaining(task.description));
  expect(result).toHaveProperty("tools.0.description", expect.stringContaining(task.description));
  expect(result).toHaveProperty("tools.0.input_schema", schema);
  expect(result).toHaveProperty("messages", request.messages);
});

test.each([["custom", "custom role, keep verbatim"], ["revived", native]])("an unmarked %s role gets a separate request-local guidance block", (_kind, base) => {
  const s = session(base, { subagent: true });
  // On revive OMP replays the start hook but sends the original base, not its return.
  const role = { type: "text", text: base };
  const assignment = { type: "text", text: "Read-only child assignment. Document <omp-model-preset>verbatim</omp-model-preset>." };
  const input = { system: [role, assignment], tools, messages: [{ role: "user", content: "inspect" }] };
  const result = s.request(input);
  expect(result).toHaveProperty("system.0", role);
  expect(result).toHaveProperty("system.1", assignment);
  expect(result).toHaveProperty("messages", input.messages);
  expect(result).toHaveProperty("tools", tools);
  expect(JSON.stringify(result).split(codeMarker)).toHaveLength(2);
  expect(s.request(result)).toEqual(result);
});

test.each([
  ["google-generative-ai", "config"],
  ["google-vertex", "config"],
  ["google-gemini-cli", "request"],
  ["antigravity-cli", "request"],
  ["factory-droid-agent", "flat"],
] as const)("a %s Gemini envelope selects the wire model and guides only a callable Eval", (api, layout) => {
  const s = session(native);
  const first = s.request({ system: s.blocks[0], messages: [], tools }) as { system: string };
  expect(first.system).toContain(codeMarker);
  const user = { role: "user", parts: [{ text: first.system }] };
  const model = "gateway/previewGeMiNiCarbon";
  const systemInstruction = { parts: [{ text: first.system }] };
  const taskDescription = "Read-only research MUST use `scout` only when files unknown.";
  const declarations = defs.map(({ name, parameters }) => ({
    name, parametersJsonSchema: parameters, description: name === "task" ? taskDescription : name,
  }));
  const request = { systemInstruction, contents: [user] };
  const toolGroups = [{ functionDeclarations: declarations }];
  const wrap = (config: { tools?: typeof toolGroups; toolConfig?: { functionCallingConfig: { mode: string } } } = {}) => {
    const body = { systemInstruction, ...config };
    if (layout === "config") return { model, contents: [user], config: body };
    if (layout === "request") return { model, request: { ...request, ...config } };
    return { model, ...request, ...config };
  };
  const path = layout === "flat" ? "" : `${layout}.`;
  const rolePath = `${path}systemInstruction.parts.0.text`;
  const expectDeltas = (target: unknown, toolNames: string[]) => {
    for (const text of presetTexts(model, toolNames)) expect(target).toHaveProperty(rolePath, expect.stringContaining(presetTag(text)));
  };
  const sectionText = (target: unknown): string => {
    let current: unknown = target;
    for (const key of rolePath.split(".")) current = (current as Record<string, unknown> | undefined)?.[key];
    if (typeof current !== "string") throw new Error("Expected projected system text");
    return current;
  };
  const retry = s.request(wrap(), { ...claude, api });
  expectDeltas(retry, []);
  expect(retry).toHaveProperty(rolePath, expect.not.stringContaining(codeMarker));
  expectCodeModeOutsidePresets(sectionText(retry), false);
  expectNativeSections(sectionText(retry));
  expect(retry).toHaveProperty(layout === "request" ? "request.contents" : "contents", [user]);
  expect(retry).toHaveProperty("model", model);

  const withEval = s.request(wrap({ tools: toolGroups }), { ...claude, api });
  expectDeltas(withEval, activeNames);
  expect(withEval).toHaveProperty(rolePath, expect.stringContaining(codeMarker));
  expectCodeModeOutsidePresets(sectionText(withEval), true);
  expect(withEval).toHaveProperty(rolePath, expect.stringContaining("Use the native `task` schema and returned agent ids."));
  expect(withEval).toHaveProperty(`${path}tools`, [{ functionDeclarations: declarations.map(tool =>
    tool.name === "task" ? { ...tool, description: adaptResearchRouting(taskDescription) } : tool) }]);
  const disabled = s.request(wrap({ tools: toolGroups, toolConfig: { functionCallingConfig: { mode: "NONE" } } }), { ...claude, api });
  expectDeltas(disabled, []);
  expect(disabled).toHaveProperty(rolePath, expect.not.stringContaining(codeMarker));
});

test("ACP Antigravity receives Gemini's turn-start Eval guidance only with an active Eval tool", () => {
  const model = { id: "previewGeminiHydrogen", api: "antigravity-acp" };
  const active = session(native, { model });
  const restricted = session(native, { model, active: ["task"] });
  const providerHookBacked = session(native, { model: { ...model, api: "google-generative-ai" } });
  expect(active.blocks[0]).toContain(codeMarker);
  expectCodeModeOutsidePresets(active.blocks[0], true);
  expectNativeSections(active.blocks[0]);
  expect(restricted.blocks[0]).not.toContain(codeMarker);
  expect(providerHookBacked.blocks[0]).not.toContain(codeMarker);
  expect(active.blocks.slice(1)).toEqual(restricted.blocks.slice(1));
  // A fallback to the Google envelope still refreshes availability on the wire.
  const payload = { model: model.id, request: { contents: [], systemInstruction: { parts: [{ text: active.blocks[0] }] } } };
  expect(active.request(payload, { ...model, api: "google-gemini-cli" }))
    .toHaveProperty("request.systemInstruction.parts.0.text", expect.not.stringContaining(codeMarker));
});

test.each(["claude-sonnet-5-5", "unrecognized-model"])("a pi-native gateway gives %s turn-start Eval guidance because it bypasses the payload hook", id => {
  const direct = { id, api: "anthropic-messages" };
  const model = { ...direct, transport: "pi-native" };
  const active = session(native, { model });
  const restricted = session(native, { model, active: ["task"] });
  const providerHookBacked = session(native, { model: direct });
  expect(active.blocks[0].split(codeMarker)).toHaveLength(2);
  expectCodeModeOutsidePresets(active.blocks[0], true);
  expectNativeSections(active.blocks[0]);
  if (id === "unrecognized-model") expect(active.blocks[0]).not.toContain("<omp-model-preset>");
  else for (const text of presetTexts(id)) expect(active.blocks[0]).toContain(presetTag(text));
  expect(restricted.blocks[0]).not.toContain(codeMarker);
  expect(providerHookBacked.blocks[0]).not.toContain(codeMarker);
  expect(active.blocks.slice(1)).toEqual(restricted.blocks.slice(1));
  // Falling back to a direct transport replaces the turn-start copy with live guidance.
  const input = { system: active.blocks[0], messages: [], tools };
  expect((active.request(input, direct) as typeof input).system.split(codeMarker)).toHaveLength(2);
  expect(active.request({ ...input, tools: [] }, direct)).toHaveProperty("system", expect.not.stringContaining(codeMarker));
});

test("a provider prefix survives the role refresh in coalesced Responses instructions", () => {
  const s = session(native);
  const model = { id: "grok-4.7", api: "factory-droid-agent" };
  const prefix = "Provider identity. A quoted <omp-model-preset>example</omp-model-preset> is not the host role.\n\n";
  const input = [{ role: "user", content: s.blocks[0] }];
  const functions = defs.map(({ name, description, parameters }) => ({ type: "function", name, description, parameters }));
  const request = { instructions: s.blocks[0], input, tools: functions };
  const plain = s.request(request, model) as typeof request;
  const profile = renderPreset(model, { surface: "app", toolNames: activeNames });
  if (!profile) throw new Error("Expected the Grok profile");
  expect(profile.name).toBe("grok-4.7");
  for (const text of Object.values(profile.sections)) {
    if (text) expect(plain.instructions).toContain(presetTag(text));
  }
  expectNativeSections(plain.instructions);
  expectCodeModeOutsidePresets(plain.instructions, true);
  expect(plain.instructions).toContain("await tool.task(");
  const prefixed = s.request({ ...request, instructions: prefix + request.instructions }, model) as typeof request;
  expect(prefixed.instructions).toBe(prefix + plain.instructions);
  expect(prefixed.input).toBe(input);
  expect(s.request(prefixed, model)).toEqual(prefixed);
});

test("Devin's assigned Gemini backend gets the Gemini profile without replacing native tool declarations", () => {
  const s = session(native);
  const router = { id: "adaptive", api: "devin-agent" };
  const input = {
    prompt: s.blocks[0], chatModelUid: "MODEL_GOOGLE_GEMINI_PRO",
    chatMessagePrompts: [{ prompt: "inspect" }],
    tools: defs.map(tool => ({ name: tool.name, jsonSchemaString: JSON.stringify(tool.parameters) })),
  };
  const retry = s.request(input, router) as typeof input;
  const profile = renderPreset({ id: input.chatModelUid }, { surface: "app", toolNames: activeNames });
  if (!profile) throw new Error("Expected the Gemini profile");
  expect(profile.name).toBe("gemini-4-argon");
  expect(retry.prompt).toContain(codeMarker);
  expectCodeModeOutsidePresets(retry.prompt, true);
  for (const text of Object.values(profile.sections)) {
    if (text) expect(retry.prompt).toContain(presetTag(text));
  }
  expectNativeSections(retry.prompt);
  expect({ ...retry, prompt: input.prompt }).toEqual(input);
  const unassigned = s.request({ ...input, chatModelUid: "MODEL_OPENAI_GPT" }, router) as typeof input;
  expect(unassigned.prompt).toContain(codeMarker);
  expect(unassigned.prompt).not.toContain("<omp-model-preset>");
  expectNativeSections(unassigned.prompt);
});

test("Devin's adaptive SWE-2.1 assignment gets Kimi K3 guidance without changing the assigned lane", () => {
  const router = { id: "adaptive", api: "devin-agent" };
  const s = session(native, { model: router });
  expect(s.blocks[0]).toBe(native);
  const input = {
    prompt: s.blocks[0], chatModelUid: "swe-2-1-xhigh-lightning", modelAssignmentJwt: "test-assignment",
    chatMessagePrompts: [{ prompt: "inspect" }], tools: [],
  };
  const result = s.request(input, router) as typeof input;
  const profile = renderPreset({ id: "kimi-k3" }, { surface: "app", toolNames: [] });
  if (!profile) throw new Error("Expected the Kimi K3 profile");
  expect(profile.name).toBe("kimi-k3");
  for (const text of Object.values(profile.sections)) {
    if (text) expect(result.prompt).toContain(presetTag(text));
  }
  expectNativeSections(result.prompt);
  expect({ ...result, prompt: input.prompt }).toEqual(input);
  const labeledRouter = { ...router, name: "SWE-2.1" };
  const next = s.request({ ...result, chatModelUid: "swe-2-1-preview" }, labeledRouter) as typeof input;
  expect(next.prompt).not.toContain("<omp-model-preset>");
  expect(next.prompt).toBe(native);
  expect(next.chatModelUid).toBe("swe-2-1-preview");
});
