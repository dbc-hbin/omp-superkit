import { strict as assert } from "node:assert";
import type { PresetSections } from "../../prompts/models/catalog";
import type { HostPreset } from "../../src/request/presets";
import { nativeChanges } from "../../src/request/native-lines";
import { requestToolView } from "../../src/request/request-tools";

export function nativePrompt(text: string): string {
  return text
    .replace(/\n\n<omp-model-preset>\n[\s\S]*?\n<\/omp-model-preset>/g, "")
    .replace(/\n\n<omp-code-mode>\n[\s\S]*?\n<\/omp-code-mode>/g, "");
}

/** Non-cached provider-hook callable tool names: wire tools plus enabled tools in Eval's catalog. */
export function callableToolNames(payload: unknown, api: string, activeTools: readonly string[]): string[] {
  return requestToolView(payload, api, activeTools.map(name => ({ name }))).map(tool => tool.name);
}

/** Compare the provider's actual ordered preset blocks with the rendered shipped model sections. */
export function assertShippedDeltas(system: string, profile: HostPreset, label: string): string[] {
  const { sections } = profile;
  const order = ["engineering", "general", "exploration", "before_editing", "verify", "delivery"] as const;
  const headings = {
    engineering: /^# Engineering$/m, general: /^# General$/m, exploration: /^# Exploration$/m,
    before_editing: /^# 1\. Before Editing$/m, verify: /^# 2\. (?:Verify|Hand-off)$/m,
    delivery: /^[§⁂] Delivery$/m,
  };
  for (const key of Object.keys(sections)) {
    assert((order as readonly string[]).includes(key), `${label}: unexpected section slot ${key}`);
    assert(sections[key as keyof PresetSections] === undefined || typeof sections[key as keyof PresetSections] === "string",
      `${label}: section ${key} must be a string or undefined`);
  }
  const expected: string[] = [];
  for (const slot of order) {
    const text = sections[slot];
    if (!text && !profile.replace?.[slot]?.length && !profile.remove?.[slot]?.length) continue;
    const heading = headings[slot].exec(system);
    assert(heading, `${label}: missing native ${slot} heading`);
    const start = heading.index + heading[0].length + 1;
    const body = system.slice(start).split(/\n(?:# |[§⁂] )/, 1)[0];
    const native = nativePrompt(body);
    const lines = native.split("\n");
    assert(!nativeChanges(profile, key => key === slot ? native : undefined).length,
      `${label}: uncorrected native rule in ${slot}`);
    const additions: string[] = [];
    for (const rule of profile.replace?.[slot] ?? []) {
      const count = lines.filter(line => line === rule.to).length;
      assert(count <= 1, `${label}: repeated replacement in ${slot}`);
      if (!count && rule.fallback) additions.push(rule.fallback);
    }
    if (text) additions.push(text);
    for (const addition of additions) {
      assert(body.includes(`<omp-model-preset>\n${addition}\n</omp-model-preset>`), `${label}: missing or misplaced ${slot} instructions`);
      expected.push(addition);
    }
  }
  assert(expected.length > 0, `${label}: expected at least an engineering section`);
  assert(expected.every(text => text.trim().length > 0), `${label}: empty instruction`);
  assert(!expected.some(text => text.includes("<omp-model-preset>") || text.includes("</omp-model-preset>")),
    `${label}: model section must not contain a preset wrapper marker`);
  const regions = Array.from(system.matchAll(/<omp-model-preset>\n([\s\S]*?)\n<\/omp-model-preset>/g), match => match[1] ?? "");
  assert.equal(system.split("<omp-model-preset>").length - 1, expected.length, `${label}: unexpected opening marker`);
  assert.equal(system.split("</omp-model-preset>").length - 1, expected.length, `${label}: unexpected closing marker`);
  assert.deepEqual(regions, expected, `${label}: expected exactly the shipped instructions in native order`);
  for (const text of expected) {
    assert(system.includes(`<omp-model-preset>\n${text}\n</omp-model-preset>`), `${label}: shipped section must be byte-preserved in its preset block`);
  }
  assert(!regions.some(text => text.includes("<omp-code-mode>") || text.includes("<omp-super-policy>")),
    `${label}: code mode and super policy must be separate from model preset blocks`);
  return regions;
}
