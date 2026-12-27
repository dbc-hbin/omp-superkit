// SPDX-License-Identifier: MIT

import { extractGpt5Version, resolveModelAlias } from "./model-matchers.js";

export const GEMINI_ARGON_PRESET = "gemini-4-argon";
const GEMINI_NAME = /gemini/i;

function hasGeminiModelId(id) {
  // Strip leading namespaces, not slashes in a display label such as
  // "Gemini 4 Carbon (128k/1M)".
  if (id === undefined) return false;
  const namespace = /^(?:\[[\w.-]+\]\s*)?(?:[\w.-]+[/:@]\s*)*[\w.-]+\/\s*/;
  return GEMINI_NAME.test(id.trim().replace(namespace, ""));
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
