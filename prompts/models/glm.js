// SPDX-License-Identifier: MIT

import { buildTunedPrompt } from "./shared-prompt.js";

const GLM5_TUNING = "Prefer a cheap, permitted lookup to prolonged speculation. Work in short steps and inspect the evidence before building on it.";
export function buildGlm5Prompt(options) {
  return buildTunedPrompt(options, "claude", GLM5_TUNING);
}
