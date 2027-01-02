import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { createHostProjection } from "../../src/request/host-guidance";
import { renderPreset } from "../../src/request/presets";
import { assertShippedDeltas, nativePrompt } from "../fixtures/shipped-deltas";

const fixture = readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8");
const stock = "- Reuse existing patterns; NEVER add a second convention.";
const template = fixture.replace("Read relevant skills and rules first.", `${stock}\n- Tool failed or file changed underneath? Re-read first.`);

test.each([false, true])("wire check rejects verification appended to Delivery even in the right order (worker=%s)", subagent => {
  const profile = renderPreset({ id: "gpt-6.1-sol" }, { surface: "app", toolNames: [], subagent });
  if (!profile?.sections.verify) throw new Error("Missing verification profile");
  const base = subagent ? template.replace("# 2. Verify", "# 2. Hand-off") : template;
  const prompt = createHostProjection(base, profile)?.initial;
  if (!prompt) throw new Error("Missing host projection");
  const block = `\n\n<omp-model-preset>\n${profile.sections.verify}\n</omp-model-preset>`;
  const moved = prompt.replace(block, "").replace("§ Delivery\n", () => `§ Delivery\n${block}\n`);
  assertShippedDeltas(prompt, profile, "normal");
  expect(() => assertShippedDeltas(moved, profile, "displaced")).toThrow();
});

test("wire check accepts the fallback only when the native rule is unavailable", () => {
  const profile = renderPreset({ id: "grok-4.7" }, { surface: "app", toolNames: [] });
  const fallback = profile?.replace?.before_editing?.[0]?.fallback;
  if (!profile || !fallback) throw new Error("Missing Grok fallback");
  const changed = template.replace(stock, "New native convention");
  const prompt = createHostProjection(changed, profile)?.initial;
  if (!prompt) throw new Error("Missing host projection");
  expect(nativePrompt(prompt)).toBe(changed);
  assertShippedDeltas(prompt, profile, "drift");
  const block = `\n\n<omp-model-preset>\n${fallback}\n</omp-model-preset>`;
  expect(() => assertShippedDeltas(prompt.replace(block, ""), profile, "lost")).toThrow();
  expect(() => assertShippedDeltas(prompt.replace(block, () => block + block), profile, "duplicated")).toThrow();
  expect(() => assertShippedDeltas(prompt.replace("New native convention", stock), profile, "unnecessary fallback")).toThrow();
});
