import { buildAmazonErgoPrompt } from "./amazon-ergo.js";
import { claudeBuilders } from "./claude-shared.js";
import { buildDeepseekV41FlashPrompt } from "./deepseek-v4-1-flash.js";
import { buildDeepseekV4FlashPrompt, buildDeepseekV4ProPrompt } from "./deepseek-v4.js";
import { buildGeminiPrompt } from "./gemini.js";
import { buildGlm5Prompt } from "./glm.js";
import { buildGpt56Prompt } from "./gpt-5.6.js";
import { buildGpt6AstraPrompt } from "./gpt-6.js";
import { buildGrok46Prompt } from "./grok-4.6.js";
import { buildGrok47Prompt } from "./grok-4.7.js";
import { buildKimiK2CodePrompt } from "./kimi-k2-code.js";
import { buildKimiK3Prompt } from "./kimi-k3.js";
import { buildKimiK31Prompt } from "./kimi-k3-1.js";
import { buildKimiK32FlashPrompt } from "./kimi-k3-2-flash.js";
import { GEMINI_ARGON_PRESET, presetSharedSections, resolvePresetName } from "./model-routing.js";

const builders = new Map([
  ["amazon-ergo", buildAmazonErgoPrompt],
  ...claudeBuilders,
  ["deepseek-v4-flash", buildDeepseekV4FlashPrompt],
  ["deepseek-v4-flash-0731", buildDeepseekV4FlashPrompt],
  ["deepseek-v4-1-flash", buildDeepseekV41FlashPrompt],
  ["deepseek-v4-pro", buildDeepseekV4ProPrompt],
  [GEMINI_ARGON_PRESET, buildGeminiPrompt],
  ["glm-5.3", buildGlm5Prompt],
  ["grok-4.6", buildGrok46Prompt],
  ["grok-4.7", buildGrok47Prompt],
  ["kimi-k3-2-flash", buildKimiK32FlashPrompt],
  ["kimi-k3-1", buildKimiK31Prompt],
  ["kimi-k3", buildKimiK3Prompt],
  ["kimi-k2-8", buildKimiK2CodePrompt],
  ["kimi-k2-7", buildKimiK2CodePrompt],
  ["gpt-5.6", buildGpt56Prompt],
  ["gpt-6-astra", buildGpt6AstraPrompt],
]);

export const presetNames = [...builders.keys(), "gpt-6.2", "gpt-6.3-astra"];

export { GEMINI_ARGON_PRESET, resolvePresetName };

export function buildPreset(name, options) {
  const build = builders.get(name);
  if (!build) return undefined;
  return { name, prompt: build({ ...options, sharedSections: presetSharedSections(name) }) };
}
