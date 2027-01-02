import { readdirSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { GEMINI_ARGON_PRESET, getPresetInstructions, presetNames } from "../../prompts/models/catalog";
import { PROGRESS_REPORT, ROUTING_LINE } from "../../prompts/models/shared/shared-prompt.js";
import { renderPreset, type PresetOptions } from "../../src/request/presets";

const mainOptions: PresetOptions = { surface: "terminal", toolNames: [] };
const appOptions: PresetOptions = { surface: "app", toolNames: [] };
const toolNames = ["eval", "ask", "task", "bash", "wait", "read", "grep", "glob", "write", "edit", "todo", "web_search"];
const modelIds: Record<string, string> = { "gpt-6.2": "gpt-6.2-astra" };

function profile(name: string, options: PresetOptions) {
  const preset = renderPreset({ id: modelIds[name] ?? name }, options);
  if (preset?.name !== name) throw new Error(`Wrong preset for ${name}: ${preset?.name}`);
  return preset.sections;
}

describe("local model presets", () => {
  test("each shipped preset is registered under its own model name", async () => {
    const files = readdirSync(new URL("../../prompts/models/", import.meta.url))
      .filter(file => file.endsWith(".ts") && file !== "catalog.ts")
      .map(file => file.slice(0, -3)).sort();
    expect([...presetNames].sort()).toEqual(files);
    for (const name of files) {
      const { instructions } = await import(`../../prompts/models/${name}.ts`);
      expect(getPresetInstructions(name)).toBe(instructions);
    }
    expect(getPresetInstructions("unknown-model")).toBeUndefined();
  });

  test("specialists retain their own verification and reporting without parent orchestration", () => {
    for (const name of presetNames) {
      const main = profile(name, { surface: "app", toolNames });
      const child = profile(name, { surface: "app", toolNames, subagent: true });
      expect(child).toEqual(profile(name, { surface: "app", subagent: true, toolNames: toolNames.filter(t => t !== "task" && t !== "todo" && t !== "ask") }));
      expect(child.verify).toBeTruthy();
      expect(child.delivery).toBeTruthy();
      expect(child.verify).not.toEqual(main.verify);
      expect(child.delivery).not.toEqual(main.delivery);
      for (const sections of [main, child]) {
        for (const text of Object.values(sections)) {
          expect(text.trim()).not.toBe("");
          expect(text).not.toMatch(/<omp-model-preset>|<omp-code-mode>|\$\{/);
        }
      }
    }
  });

  test.each(["terminal", "app"] as const)("only the main agent receives the shared opening and progress guidance on %s", surface => {
    for (const name of presetNames) {
      const main = profile(name, { surface, toolNames });
      const child = profile(name, { surface, toolNames, subagent: true });
      expect(main.engineering).toStartWith(ROUTING_LINE);
      expect(main.delivery).toContain(PROGRESS_REPORT);
      for (const guidance of [ROUTING_LINE, PROGRESS_REPORT]) {
        expect(Object.values(main).join("\n").split(guidance)).toHaveLength(2);
        expect(Object.values(child).join("\n")).not.toContain(guidance);
      }
    }
  });

  test("live tool guidance follows the selected model and role", () => {
    for (const name of presetNames) {
      const app = profile(name, appOptions);
      const waiting = profile(name, { surface: "app", toolNames: ["wait"] });
      expect(Object.values(waiting).join("\n")).toContain("`wait`");
      expect(Object.values(app).join("\n")).not.toContain("`wait`");
    }
    for (const name of ["gemini-4-argon", "claude-haiku-5-5"]) {
      expect(profile(name, { surface: "app", toolNames: ["web_search"] }).exploration).not.toBe(profile(name, appOptions).exploration);
    }
    const worker = { ...appOptions, subagent: true };
    expect(profile("kimi-k3-1", { ...worker, toolNames: ["ask"] })).toEqual(profile("kimi-k3-1", worker));
    expect(profile("kimi-k3-1", { ...appOptions, toolNames: ["ask"] })).not.toEqual(profile("kimi-k3-1", appOptions));
  });

  test("original ordering, aliases and version boundaries drive selection", () => {
    const cases: [string, string | undefined][] = [
      ["openai/gpt-6-astra", "gpt-6-astra"], ["gpt-6.1-sol", "gpt-6-astra"], ["gpt-61-luna", "gpt-6-astra"],
      ["openai/gpt-6.2-sol", "gpt-6.2"], ["gpt-62-astra-fast", "gpt-6.2"],
      ["gpt-6.2-luna", "gpt-6-astra"], ["gpt-6.20-sol", "gpt-6-astra"], ["gpt-6.2", undefined],
      ["openai-codex/gpt-6.3-astra:xhigh", "gpt-6.3-astra"], ["gpt-63-astra-fast", "gpt-6.3-astra"],
      ["gpt-6.3-sol", "gpt-6-astra"], ["gpt-6.3-luna", "gpt-6-astra"], ["gpt-6.30-astra", "gpt-6-astra"],
      ["gpt-6.3-astral", undefined], ["gpt-6.3", undefined],
      ["gpt-6-astra-extra", "gpt-6-astra"], ["gpt-6-astral", undefined], ["gpt-6", undefined], ["gpt-7-astra", undefined],
      ["gpt-5.6", "gpt-5.6"], ["gpt-5.7", undefined],
      ["swe-2-max", "kimi-k3"], ["swe-2-maximum", undefined], ["k3", "kimi-k3"],
      ["k3.1-pro", "kimi-k3-1"], ["kimi-k3.1-pro-highspeed", "kimi-k3-1"], ["k3p1", "kimi-k3-1"],
      ["kimi-k2p8", "kimi-k2-8"], ["kimi-k2.80", undefined],
      ["claude-fable-5.2", "claude-fable-5-2"], ["anthropic/claude-mythos-5-2", "claude-fable-5-2"],
      ["claude-fable-5-2-20261109", "claude-fable-5-2"], ["claude-fable-5-20261109", "claude-fable-5"],
      ["claude-fable-5.20", "claude-fable-5"], ["claude-fable-5.5", "claude-fable-5"],
      ["claude-fable-5.1", "claude-fable-5-1"], ["claude-fable-5", "claude-fable-5"],
      ["claude-mythos-5.1", "claude-fable-5-1"], ["claude-opus-5.5", "claude-opus-5-5"],
      ["claude-haiku-5.5", "claude-haiku-5-5"], ["anthropic/claude-haiku-5-5", "claude-haiku-5-5"],
      ["claude-haiku-4-5", undefined],
      ["deepseek-v4-flash-0731", "deepseek-v4-flash-0731"], ["deepseek-flash", "deepseek-v4-1-flash"],
      ["grok-4.70", undefined], ["glm-5.30", undefined], ["llama-4", undefined],
    ];
    for (const [id, name] of cases) expect(renderPreset({ id }, mainOptions)?.name).toBe(name);
    expect(renderPreset({ id: "opaque", name: "GPT 6.1 Luna" }, appOptions)?.name).toBe("gpt-6-astra");
    expect(renderPreset({ id: "opaque", name: "GPT 6.2 Sol" }, appOptions)?.name).toBe("gpt-6.2");
    expect(renderPreset({ id: "opaque", name: "GPT 6.3 Astra" }, appOptions)?.name).toBe("gpt-6.3-astra");
    expect(renderPreset({ id: "gpt-6.2-astra", name: "GPT 6.3 Astra" }, appOptions)?.name).toBe("gpt-6.2");
    expect(renderPreset({ id: "opaque", name: "gpt-5.6" }, appOptions)?.name).toBe("gpt-5.6");
  });

  test("google-antigravity skips presets regardless of model or role", () => {
    for (const id of ["claude-opus-5.5", "gpt-6.1-terra", "gemma-4"]) {
      expect(renderPreset({ id, provider: "google-antigravity" }, mainOptions)).toBeUndefined();
      expect(renderPreset({ id, provider: "google-antigravity" }, { surface: "app", toolNames, subagent: true })).toBeUndefined();
    }
  });

  test("official and third-party DeepSeek aliases retain provider-sensitive routing", () => {
    const model = { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash" };
    expect(renderPreset({ ...model, provider: "deepseek" }, mainOptions)?.name).toBe("deepseek-v4-1-flash");
    expect(renderPreset({ ...model, provider: "openrouter" }, mainOptions)?.name).toBe("deepseek-v4-flash");
    expect(renderPreset(model, mainOptions)?.name).toBe("deepseek-v4-flash");
  });

  test("Terra aliases use Astra in main and child sessions without matching neighboring models", () => {
    for (const surface of ["terminal", "app"] as const) {
      for (const subagent of [false, true]) {
        const options: PresetOptions = { surface, toolNames, subagent };
        const astra = renderPreset({ id: "gpt-6-astra" }, options);
        expect(astra?.name).toBe("gpt-6-astra");
        for (const id of ["gpt-6.1-terra", "openai/gpt-6.1-terra-fast", "openai-codex/gpt-6.1-terra", "gpt-6-1-terra", "openai-gpt-61-terra"]) {
          expect(renderPreset({ id }, options)).toEqual(astra);
        }
        expect(renderPreset({ id: "opaque", name: "GPT 6.1 Terra" }, options)).toEqual(astra);
        for (const id of ["gpt-6.1-terrarium", "gpt-6.10-terra", "gpt-6.2-terra", "gpt-6-terra"]) {
          expect(renderPreset({ id }, options)).toBeUndefined();
        }
      }
    }
  });

  test("Gemini selects its preset on main and specialist surfaces, not from a provider label alone", () => {
    for (const surface of ["terminal", "app"] as const) {
      for (const subagent of [false, true]) {
        const options: PresetOptions = { surface, toolNames, subagent };
        expect(renderPreset({ id: "deployment-42", name: "PreviewGeMiNiPro" }, options)?.name).toBe("gemini-4-argon");
        expect(renderPreset({ id: "gemini-gateway/claude-opus-5.5" }, options)?.name).toBe("claude-opus-5-5");
        expect(GEMINI_ARGON_PRESET).toBe("gemini-4-argon");
      }
    }
  });

});
