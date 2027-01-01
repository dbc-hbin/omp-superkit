// SPDX-License-Identifier: MIT

const CLAUDE_PRESET_VERSIONS = new Set([
  "fable-5-2", "fable-5-1", "fable-5",
  "opus-5-6", "opus-5-5", "opus-5",
  "sonnet-5-6", "sonnet-5-5", "haiku-5-5",
]);

function claudePresetName(identity) {
  if (!identity) return;
  const { family, major, minor } = identity;
  const base = `${family}-${major}`;
  const exact = `${base}-${minor}`;
  if (minor !== undefined && CLAUDE_PRESET_VERSIONS.has(exact)) return `claude-${exact}`;
  if (CLAUDE_PRESET_VERSIONS.has(base)) return `claude-${base}`;
}

// undefined is unrecognized; null is recognized but must not fall back to metadata.
export function resolveModelAlias(model, claudeCorroboration) {
  const swe = resolveSWEPreset(model.id);
  if (swe !== undefined) return swe;
  const claude = extractClaudeModel(model.id, { provider: model.provider, corroboration: claudeCorroboration });
  if (claude !== undefined) return claudePresetName(claude) ?? null;
  const ergo = resolveAmazonErgoPreset(model.id);
  if (ergo !== undefined) return ergo;
  if (isGpt62Model(model)) return "gpt-6.2";
  if (isGpt63AstraModel(model)) return "gpt-6.3-astra";
  if (isGpt6FamilyModel(model)) return "gpt-6-astra";
  const gpt5Version = extractGpt5Version(model.id);
  if (gpt5Version !== undefined) return gpt5Version;
  const kimiK3Version = extractKimiK3Version(model.id);
  if (kimiK3Version !== undefined) return kimiK3Version;

  // First match wins: the 0731 snapshot and the official 4.1 alias both
  // overlap the generic DeepSeek V4 Flash matcher.
  // Retired IDs still match null so conflicting metadata cannot select a preset.
  if (isKimiK28Model(model)) return "kimi-k2-8";
  if (isKimiK27Model(model)) return "kimi-k2-7";
  if (isKimiK26Model(model)) return null;
  if (usesGlm53Preset(model)) return "glm-5.3";
  if (isGlm52Model(model)) return null;
  if (isDeepseekV4Flash0731Model(model)) return "deepseek-v4-flash-0731";
  if (isDeepseekV41FlashModel(model)) return "deepseek-v4-1-flash";
  if (isDeepseekV4FlashModel(model)) return "deepseek-v4-flash";
  if (isDeepseekV4ProModel(model)) return "deepseek-v4-pro";
  if (isGrok47Model(model)) return "grok-4.7";
  if (isGrok46Model(model)) return "grok-4.6";
  if (isGrok45Model(model)) return null;
}

function normalizeModelId(modelId) {
  return modelId.toLowerCase().replace(/\s+/g, "-");
}
function matchesModel(model, pattern, exactAlias) {
  function matches(value) {
    const normalized = normalizeModelId(value);
    return normalized === exactAlias || pattern.test(normalized);
  }
  return matches(model.id) || (model.name !== undefined && matches(model.name));
}

function resolveAmazonErgoPreset(value) {
  const id = normalizeModelId(value.trim());
  const alias = /^(?:\[[\w.-]+\]-*)?(?:[\w.-]+[/:@]-*)*(amazon-ergo|amazon-fmr\/ergo|(?:us\.|global\.)?amazon\.ergo|amazon\/ergo)(?=$|[._:@/-])/.exec(id);
  if (!alias) return;
  const version = id.slice(alias[0].length);
  if (!version && (alias[1] === "amazon-ergo" || alias[1] === "amazon-fmr/ergo")) return "amazon-ergo";
  return version === "-1.0" ? "amazon-ergo" : null;
}
export function isGpt62Model(model) {
  return matchesModel(model, /(?:^|[/@:._-])gpt[._-]?6(?:[._-]2|2)[._-](?:astra|sol)(?:$|[/@:._-])/);
}
export function isGpt63AstraModel(model) {
  return matchesModel(model, /(?:^|[/@:._-])gpt[._-]?6[._-]?3[._-]astra(?:$|[/@:._-])/);
}
export function isGpt6FamilyModel(model) {
  return matchesModel(model, /(?:^|[/@:._-])gpt[._-]?6(?:(?:[._-]\d+|\d)?[._-](?:astra|sol|luna)|[._-]?1[._-]terra)(?:$|[/@:._-])/);
}
// Accept model namespaces, the embedded OpenAI vendor prefix and the Duo Chat
// product prefix, not arbitrary text preceding a GPT version.
const GPT_MODEL = /^(?:\[[\w.-]+\]-*)?(?:[\w.-]+[/:@]-*)*(?:(?:[\w-]+\.)*openai[._-]+|duo-chat-)?gpt[._-]?(?=\d)/;
// null means a concrete GPT ID without a preset.
export function extractGpt5Version(value) {
  const normalized = normalizeModelId(value.trim());
  const model = GPT_MODEL.exec(normalized);
  if (!model) return;
  return /^5[._-]?6(?=$|[/@:-]|[._](?!\d))/.test(normalized.slice(model[0].length)) ? "gpt-5.6" : null;
}
export function isKimiK26Model(model) {
  return matchesModel(model, /(?:^|[/@._-])kimi-k2(?:[._-]|p)6(?:$|[/@._:-])/);
}
export function isKimiK27Model(model) {
  return matchesModel(model, /(?:^|[/@._-])kimi-k2(?:[._-]|p)7(?:$|[/@._:-])/, "kimi-for-coding-highspeed");
}
export function isKimiK28Model(model) {
  return matchesModel(model, /(?:^|[/@._-])kimi-k2(?:[._-]|p)8(?:$|[/@._:-])/, "kimi-for-coding");
}
export function extractKimiK3Version(value) {
  const normalized = normalizeModelId(value.trim());
  const model = /(?:^|[/@:._-])kimi-k3(?=$|[/@:._-]|p\d)|(?:^|[/@:])k3(?=[._-]\d|p\d)|^k3$/.exec(normalized);
  if (!model) return;
  const suffix = normalized.slice(model.index + model[0].length);
  const minor = /^(?:[._-]|p)(\d+)/.exec(suffix);
  // Capacity and date suffixes decorate base K3 rather than naming a minor release.
  if (!minor || /^-(?:\d+[km]|\d{8}|\d{4}-\d{2}-\d{2})(?=$|[/@:._-])/.test(suffix)) return "kimi-k3";
  const variant = suffix.slice(minor[0].length);
  if (minor[1] === "2" && /^[._-]flash(?:$|[/@:._-])/.test(variant)) return "kimi-k3-2-flash";
  if (minor[1] === "1" && /^(?:$|[/@:-]|[._](?!\d))/.test(variant)) return "kimi-k3-1";
  return null;
}
export function resolveSWEPreset(value) {
  const name = value.slice(value.lastIndexOf("/") + 1).trim();
  const id = normalizeModelId(name);
  if (!/(?:^|[@:._-])swe-?\d/.test(id)) return undefined;
  // Devin's wire ID puts effort before speed (high-lightning); the catalog
  // label puts speed first (SWE-2.1 Ultrafast High).
  if (/^swe-?2[.-]1(?:-(?:low|medium|high|xhigh|max))?(?:-(?:fast|ultrafast|lightning))?(?::(?:low|medium|high|xhigh|max))?$/.test(id)
    || /^SWE-2\.1\s+Ultrafast\s+(?:Low|Medium|High|XHigh|Max)$/i.test(name)) return "kimi-k3";
  if (/(?:^|[@:._-])swe-2-(?:medium|high|max)(?:$|[@:._])/.test(id)) return "kimi-k3";
  // The ID identifies a SWE model or composite, not an opaque deployment.
  // An unsupported lane must not inherit a supported display name or logical ID.
  return null;
}
export function isDeepseekV4Flash0731Model(model) {
  return matchesModel(model, /(?:^|[/@:._-])deepseek[._-]v4[._-]flash[.:_-]0731(?:$|[/@:._-])/);
}
const DEEPSEEK_V4_FLASH = /(?:^|[/@:._-])deepseek[._-]v4[._-]flash(?:$|[/@:._-])/;
export function isDeepseekV4FlashModel(model) {
  return matchesModel(model, DEEPSEEK_V4_FLASH);
}
export function isDeepseekV41FlashModel(model) {
  return matchesModel(model, /(?:^|[/@:._-])deepseek[._-](?:v4(?:[._-]1|p1)[._-])?flash(?:$|[/@:._-])/)
    || (model.provider === "deepseek" && DEEPSEEK_V4_FLASH.test(normalizeModelId(model.id)));
}
export function isDeepseekV4ProModel(model) {
  return matchesModel(model, /(?:^|[/@:._-])deepseek[._-]v4[._-]pro(?:$|[/@:._-])/);
}
export function isGlm52Model(model) {
  return matchesModel(model, /(?:^|[/@._-])glm(?:[._-]|p)5(?:[._-]|p)2(?:$|[/@._:-])/);
}
export function usesGlm53Preset(model) {
  return matchesModel(model, /(?:^|[/@._-])glm(?:[._-]|p)5(?:[._-]|p)[34](?:$|[/@._:-])/);
}
export function isGrok45Model(model) {
  return matchesModel(model, /(?:^|[/@:._-])grok(?:[._-]|p)?4(?:[._-]|p)?5(?:$|[/@._:-])/);
}
export function isGrok46Model(model) {
  return matchesModel(model, /(?:^|[/@:._-])grok(?:[._-]|p)?4(?:[._-]|p)?6(?:$|[/@._:-])/);
}
export function isGrok47Model(model) {
  return matchesModel(model, /(?:^|[/@:._-])grok(?:[._-]|p)?4(?:[._-]|p)?7(?:$|[/@._:-])/);
}
// A model alias can carry a gateway namespace, a date or revision, and delivery
// qualifiers. Match the whole alias rather than a Claude substring in another model.
const CLAUDE_BRAND = /(?:[\w-]+\.)*claude[\s._-]+/.source;
const CLAUDE_FAMILY = /(fable|mythos|opus|sonnet|haiku)/.source;
// Version-first aliases, such as claude-4.6-opus, require the Claude brand.
// GitLab's Duo Chat deployment alias is a family-first name with its own prefix.
const CLAUDE_MODEL = new RegExp(
  String.raw`^(?:\[[\w.-]+\]\s*)?(?:[\w.-]+[/:@]\s*)*(?:(?:${CLAUDE_BRAND}|(duo-chat-))?${CLAUDE_FAMILY}[\s._-]+(\d+)`
  + String.raw`|${CLAUDE_BRAND}(\d+)(?:[._-](\d+))?[\s._-]+${CLAUDE_FAMILY})(?=$|[\s._:@-])`,
);
const CLAUDE_RELEASE = /^(?:-+(?!\d{8}(?=$|[-:@]))(\d+))?(?:[-:@]+(?:\d{8}|\d{4}-\d{2}-\d{2}|v\d+(?::\d+)?|\d+[km]|batch|default|fast(?:-mode)?|free|low|medium|high|extra-high|xhigh|max|thinking|preview|latest))*$/;
const DISTILLED_MODEL = /(?:^|[^a-z0-9])distill(?:ed|ation)?(?:$|[^a-z0-9])/;

// undefined means no Claude identity; null means a recognized but rejected alias.
export function extractClaudeModel(value, { provider, corroboration } = {}) {
  if (value === undefined) return;
  const id = value.trim().toLowerCase();
  if (DISTILLED_MODEL.test(id)) return null;

  const alias = CLAUDE_MODEL.exec(id);
  if (!alias) return;
  const [, duoChat, familyFirst, major, versionFirstMajor, versionFirstMinor, versionFirstFamily] = alias;
  if (duoChat && provider !== undefined && provider !== "gitlab-duo") return null;
  // Preserve namespace punctuation above, and keep ':'/'@' distinct from version separators.
  const release = CLAUDE_RELEASE.exec(id.slice(alias[0].length).replace(/[\s._]+/g, "-"));
  if (!release || (versionFirstFamily && release[1] !== undefined)) return null;

  const modelFamily = familyFirst ?? versionFirstFamily;
  const family = modelFamily === "mythos" ? "fable" : modelFamily;
  // Venice can concatenate the major and minor in a bare Claude deployment ID.
  // Only split the digits if independent metadata names that exact release.
  if (provider === "venice" && familyFirst && id === `claude-${familyFirst}-${major}` && /^[1-9]\d$/.test(major)) {
    const reference = extractClaudeModel(corroboration);
    if (reference?.family === family && reference.major === major[0] && reference.minor === major[1]) {
      return reference;
    }
  }
  return {
    family,
    major: major ?? versionFirstMajor,
    minor: versionFirstFamily ? versionFirstMinor : release[1],
  };
}
