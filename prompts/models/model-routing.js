// SPDX-License-Identifier: MIT

import {
  extractClaudeModel,
  extractGpt5Version,
  extractKimiK3Version,
  isDeepseekV41FlashModel,
  isDeepseekV4Flash0731Model,
  isDeepseekV4FlashModel,
  isDeepseekV4ProModel,
  isGlm52Model,
  isGpt62Model,
  isGpt63AstraModel,
  isGpt6FamilyModel,
  isGrok45Model,
  isGrok46Model,
  isGrok47Model,
  isKimiK26Model,
  isKimiK27Model,
  isKimiK28Model,
  resolveSWEPreset,
  usesGlm53Preset,
} from "./model-matchers.js";

const CLAUDE_PRESET_VERSIONS = new Set([
  "fable-5-2", "fable-5-1", "fable-5",
  "opus-5-6", "opus-5-5", "opus-5",
  "sonnet-5-6", "sonnet-5-5", "haiku-5-5",
]);
export const GEMINI_ARGON_PRESET = "gemini-4-argon";
const GEMINI_NAME = /gemini/i;

function hasGeminiModelId(id) {
  // Strip leading namespaces, not slashes in a display label such as
  // "Gemini 4 Carbon (128k/1M)".
  if (id === undefined) return false;
  const namespace = /^(?:\[[\w.-]+\]\s*)?(?:[\w.-]+[/:@]\s*)*[\w.-]+\/\s*/;
  return GEMINI_NAME.test(id.trim().replace(namespace, ""));
}

function claudePresetName(identity) {
  if (!identity) return;
  const { family, major, minor } = identity;
  const base = `${family}-${major}`;
  const exact = `${base}-${minor}`;
  if (minor !== undefined && CLAUDE_PRESET_VERSIONS.has(exact)) return `claude-${exact}`;
  if (CLAUDE_PRESET_VERSIONS.has(base)) return `claude-${base}`;
}

// First match wins: the 0731 snapshot and the official 4.1 alias both
// overlap the generic DeepSeek V4 Flash matcher.
// Retired IDs still match null so conflicting metadata cannot select a preset.
const FAMILY_PRESETS = [
  { matches: isKimiK28Model, preset: "kimi-k2-8" },
  { matches: isKimiK27Model, preset: "kimi-k2-7" },
  { matches: isKimiK26Model, preset: null },
  { matches: usesGlm53Preset, preset: "glm-5.3" },
  { matches: isGlm52Model, preset: null },
  { matches: isDeepseekV4Flash0731Model, preset: "deepseek-v4-flash-0731" },
  { matches: isDeepseekV41FlashModel, preset: "deepseek-v4-1-flash" },
  { matches: isDeepseekV4FlashModel, preset: "deepseek-v4-flash" },
  { matches: isDeepseekV4ProModel, preset: "deepseek-v4-pro" },
  { matches: isGrok47Model, preset: "grok-4.7" },
  { matches: isGrok46Model, preset: "grok-4.6" },
  { matches: isGrok45Model, preset: null },
];

// undefined is unrecognized; null is recognized but must not fall back to metadata.
function resolveModelAlias(model, claudeCorroboration) {
  const swe = resolveSWEPreset(model.id);
  if (swe !== undefined) return swe;
  const claude = extractClaudeModel(model.id, { provider: model.provider, corroboration: claudeCorroboration });
  if (claude !== undefined) return claudePresetName(claude) ?? null;
  if (isGpt62Model(model)) {
    return "gpt-6.2";
  }
  if (isGpt63AstraModel(model)) {
    return "gpt-6.3-astra";
  }
  if (isGpt6FamilyModel(model)) {
    return "gpt-6-astra";
  }
  const gpt5Version = extractGpt5Version(model.id);
  if (gpt5Version !== undefined) {
    return gpt5Version;
  }
  const kimiK3Version = extractKimiK3Version(model.id);
  if (kimiK3Version !== undefined) {
    return kimiK3Version;
  }
  for (const { matches, preset } of FAMILY_PRESETS) {
    if (matches(model)) return preset;
  }
}

// Unlike an unrecognized model, this route also opts out of tool and Eval guidance.
export function providerOwnsPrompt(model) {
  return model.provider === "google-antigravity";
}

export function resolvePresetName(model) {
  if (providerOwnsPrompt(model)) return;
  const { class: lineage, logicalId } = model.identity ?? {};
  if (hasGeminiModelId(model.id) || hasGeminiModelId(logicalId) || hasGeminiModelId(model.name)) {
    return GEMINI_ARGON_PRESET;
  }
  const alias = logicalId ?? model.name;
  const allowsClaudeMetadata = lineage === undefined || lineage === "unknown" || lineage === "anthropic";
  const direct = resolveModelAlias({ id: model.id, provider: model.provider }, allowsClaudeMetadata ? alias : undefined);
  // Billing variants can omit the snapshot from the wire ID. Refine only
  // a generic V4 Flash ID, never a specific revision or another family.
  if (direct === "deepseek-v4-flash" && alias !== undefined &&
      (lineage === undefined || lineage === "unknown" || lineage === "deepseek") &&
      resolveModelAlias({ id: alias, provider: model.provider }) === "deepseek-v4-flash-0731") {
    return "deepseek-v4-flash-0731";
  }
  if (direct !== undefined) return direct ?? undefined;

  let preset = alias === undefined ? undefined : resolveModelAlias({ id: alias, provider: model.provider });
  if (preset === undefined && alias !== undefined && logicalId === undefined) {
    // An OpenAI catalog label can append the concrete model to the deployed
    // alias, e.g. "Chat Latest (GPT-5.6 Sol)" for "openai/chat-latest".
    const label = /^(.+?)\s+\(([^()]+)\)$/.exec(alias.trim());
    const segments = model.id.trim().toLowerCase().split(/[/:@]/);
    const openai = lineage === "openai" || segments.at(-2) === "openai";
    if (openai && label && label[1].toLowerCase().replace(/\s+/g, "-") === segments.at(-1)) {
      preset = extractGpt5Version(label[2]);
    }
  }

  if (preset === undefined && lineage === "gemini" && logicalId === undefined) return GEMINI_ARGON_PRESET;
  if (!preset) return;
  if (preset.startsWith("claude-") && !allowsClaudeMetadata) return;
  if (lineage !== undefined && lineage !== "unknown") {
    if (preset.startsWith("gpt-") && lineage !== "openai") return;
    if (preset.startsWith("kimi-") && lineage !== "kimi") return;
  }
  return preset;
}
const FULL_SHARED_SECTION_PRESETS = new Set([
  "claude-fable-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
  "claude-opus-5-6",
  "claude-opus-5-5",
  "claude-opus-5",
]);
export function presetSharedSections(name) {
  return name !== undefined && FULL_SHARED_SECTION_PRESETS.has(name) ? "full" : "diet";
}
