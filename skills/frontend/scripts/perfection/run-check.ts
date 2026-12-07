import { readFileSync } from "node:fs"
import type { Finding } from "./accent-stripes/findings"
import type { SourceFile } from "./accent-stripes/lint"
import { collectFiles } from "./collect-files"

type Check<Rule extends string> = {
	readonly name: string
	readonly messages: Readonly<Record<Rule, string>>
	readonly lint: (files: readonly SourceFile[]) => readonly (Omit<Finding, "rule"> & { readonly rule: Rule })[]
	readonly summarize: (count: number) => string
}

export function runCheck<Rule extends string>({ name, messages, lint, summarize }: Check<Rule>): number {
	const argv = process.argv.slice(2)
	const targets = argv.filter((arg) => arg !== "--json")
	if (targets.length === 0) {
		process.stderr.write(`usage: ${name}.ts [--json] <file-or-dir>...\n`)
		return 2
	}
	const { paths, missing } = collectFiles(targets)
	if (missing.length > 0) {
		process.stderr.write(`${name}: cannot read ${missing.join(", ")}\n`)
		return 2
	}
	const findings = lint(paths.map((path) => ({ path, text: readFileSync(path, "utf8") })))
	if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(findings, null, 2)}\n`)
	else {
		for (const f of findings) {
			process.stdout.write(`${f.file}:${f.line}:${f.column}  ${f.rule}  ${messages[f.rule]}\n    > ${f.excerpt}\n`)
		}
		process.stdout.write(`${name}: ${paths.length} file(s), ${summarize(findings.length)}\n`)
	}
	return findings.length === 0 ? 0 : 1
}
