#!/usr/bin/env bun
// Flags coloured one-side bars on any box and accent outlines on rounded cards in CSS, Tailwind and JSX.
// Usage: bun check-accent-stripes.ts [--json] <file-or-dir>...   Exit 0 clean, 1 findings, 2 usage or unreadable target.
import { FIX_HINT, RULE_MESSAGES } from "./accent-stripes/findings"
import { lintFiles } from "./accent-stripes/lint"
import { runCheck } from "./run-check"

process.exitCode = runCheck({
	name: "check-accent-stripes",
	messages: RULE_MESSAGES,
	lint: lintFiles,
	summarize: (count) => count === 0 ? "no accent stripes" : `${count} accent stripe(s); ${FIX_HINT}`,
})
