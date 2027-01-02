import { expect, test } from "bun:test";
import { renderPreset } from "../../src/request/presets";

test.each([
  [{ id: "glm-5.4" }, "glm-5.3"],
  [{ id: "zai-coding-plan/glm-5.4" }, "glm-5.3"],
  [{ id: "deployment-42", name: "GLM 5.4" }, "glm-5.3"],
  [{ id: "glm-5.40" }, undefined],
] as const)("selects the intended GLM preset for %j", (model, name) => {
  const preset = renderPreset(model, { surface: "terminal", toolNames: ["read", "ask"] });
  expect(preset?.name).toBe(name);
  if (!name) return;
  expect(preset?.sections.engineering).toBeTruthy();

  const child = renderPreset(model, { surface: "terminal", toolNames: ["read", "ask", "task", "todo"], subagent: true });
  const filtered = renderPreset(model, { surface: "terminal", toolNames: ["read", "ask"], subagent: true });
  expect(child?.name).toBe(name);
  expect(child).toEqual(filtered);
  expect(child?.sections.verify).toContain("## Verification");
  expect(child?.sections.delivery).toContain("## Specialist Reply");
});