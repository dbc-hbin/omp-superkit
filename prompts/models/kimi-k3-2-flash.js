// SPDX-License-Identifier: MIT

import { buildExecutionToolingParagraph } from "./execution-tooling.js";
import { buildDynamicSystemPrompt } from "./shared-prompt.js";

const KIMI_K32_FLASH_TUNING = `## Scope

Respect read and write boundaries independently.
Permission to inspect a dependency does not authorize modifying it.
Do not expand the task into unsolicited cleanup or feature work.

## Reasoning

Handle mechanical work directly. Reserve deeper reasoning for
competing causes, consequential ambiguity, difficult correctness
conditions, and irreversible decisions.

Continue reasoning only when it could change the next action.

## Communication

Treat requested output length and format as requirements.
For routine answers, prefer a short paragraph or a few bullets.
Expand only when correctness or the request requires it.`;

export function buildKimiK32FlashPrompt(options) {
  const tooling = buildExecutionToolingParagraph({ toolNames: options.selectedTools, dialect: "kimi", subagent: options.subagent });
  return buildDynamicSystemPrompt({ ...options, tuningSection: tooling + KIMI_K32_FLASH_TUNING });
}
