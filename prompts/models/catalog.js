// Local model templates retain text adapted from Senpi (MIT; see LICENSE).
// Source: https://github.com/code-yeongyu/senpi/tree/8f7ecd5b37a6bd29ec973ed77ee96221e72dda9b

import { claudeBuilders } from "./claude-shared.js";
import { buildDeepseekV41FlashPrompt } from "./deepseek-v4-1-flash.js";
import { buildDeepseekV4FlashPrompt, buildDeepseekV4ProPrompt } from "./deepseek-v4.js";
import { buildGeminiPrompt } from "./gemini.js";
import { buildGlm52Prompt } from "./glm-5-2.js";
import { buildGlm53Prompt } from "./glm-5-3.js";
import { buildGpt5Prompt } from "./gpt-5.js";
import { buildGpt52Prompt } from "./gpt-5.2.js";
import { buildGpt53CodexPrompt } from "./gpt-5.3-codex.js";
import { buildGpt54Prompt } from "./gpt-5.4.js";
import { buildGpt55Prompt } from "./gpt-5.5.js";
import { buildGpt56Prompt } from "./gpt-5.6.js";
import { buildGpt6AstraPrompt } from "./gpt-6-astra.js";
import { buildGrok45Prompt } from "./grok-4.5.js";
import { buildGrok46Prompt } from "./grok-4.6.js";
import { buildGrok47Prompt } from "./grok-4.7.js";
import { buildKimiK26Prompt } from "./kimi-k2-6.js";
import { buildKimiK2CodePrompt } from "./kimi-k2-code.js";
import { buildKimiK3Prompt } from "./kimi-k3.js";
import { buildKimiK31Prompt } from "./kimi-k3-1.js";
import { GEMINI_ARGON_PRESET, presetSharedSections, resolvePresetName } from "./model-routing.js";

const builders = new Map([
  ...claudeBuilders,
  ["deepseek-v4-flash", buildDeepseekV4FlashPrompt],
  ["deepseek-v4-flash-0731", buildDeepseekV4FlashPrompt],
  ["deepseek-v4-1-flash", buildDeepseekV41FlashPrompt],
  ["deepseek-v4-pro", buildDeepseekV4ProPrompt],
  [GEMINI_ARGON_PRESET, buildGeminiPrompt],
  ["glm-5.2", buildGlm52Prompt],
  ["glm-5.3", buildGlm53Prompt],
  ["grok-4.5", buildGrok45Prompt],
  ["grok-4.6", buildGrok46Prompt],
  ["grok-4.7", buildGrok47Prompt],
  ["kimi-k3-1", buildKimiK31Prompt],
  ["kimi-k3", buildKimiK3Prompt],
  ["kimi-k2-8", buildKimiK2CodePrompt],
  ["kimi-k2-7", buildKimiK2CodePrompt],
  ["kimi-k2-6", buildKimiK26Prompt],
  ["gpt-5", buildGpt5Prompt],
  ["gpt-5.2", buildGpt52Prompt],
  ["gpt-5.3-codex", buildGpt53CodexPrompt],
  ["gpt-5.4", buildGpt54Prompt],
  ["gpt-5.5", buildGpt55Prompt],
  ["gpt-5.6", buildGpt56Prompt],
  ["gpt-6-astra", buildGpt6AstraPrompt],
]);

export const presetNames = [...builders.keys(), "gpt-6.2"];

export { GEMINI_ARGON_PRESET, resolvePresetName };

export function buildPreset(name, options) {
  const build = builders.get(name);
  if (!build) return undefined;
  return { name, prompt: build({ ...options, sharedSections: presetSharedSections(name) }) };
}
