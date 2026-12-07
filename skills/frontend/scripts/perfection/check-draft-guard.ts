#!/usr/bin/env bun
// The draft guard in one command: accent stripes plus generated-look copy and markup (promo copy, emoji icons, hype badges, vanity stats).
// Usage: bun check-draft-guard.ts [--json] <file-or-dir>...   Exit 0 clean, 1 findings, 2 usage or unreadable target.
import { RULE_MESSAGES } from "./accent-stripes/findings"
import { lintFiles } from "./accent-stripes/lint"
import { DRAFT_RULE_MESSAGES } from "./draft-guard/findings"
import { lintDraft } from "./draft-guard/lint"
import { runCheck } from "./run-check"

process.exitCode = runCheck({
	name: "check-draft-guard",
	messages: { ...RULE_MESSAGES, ...DRAFT_RULE_MESSAGES },
	lint: (files) => [...lintFiles(files), ...lintDraft(files)].sort(
		(a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column,
	),
	summarize: (count) => count === 0 ? "clean" : `${count} finding(s); fix each before visual QA`,
})
