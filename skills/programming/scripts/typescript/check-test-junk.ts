#!/usr/bin/env bun
/**
 * Detect syntactic test anti-patterns. Runtime behavior and test usefulness still need review.
 *
 * Opt out per line with a trailing comment naming the rule and the reason:
 *   // test-junk-ok: fixed-sleep debounce window is the behavior under test
 *
 * Usage:
 *   bun run scripts/typescript/check-test-junk.ts [--json] [--git-files] <file-or-dir>...
 *
 * Exit codes: 0 no findings, 1 findings, 2 input error.
 * Each class is explained in references/testing/junk-classes.md; a finding here is a candidate
 * to prove with references/testing/README.md "test your test", not an automatic deletion.
 */

import { lstatSync, readdirSync, readFileSync, statSync } from "node:fs"
import { basename, join } from "node:path"
import process from "node:process"

import {
  collectReadVariables,
  greppedVariable,
  languageOf,
  LINE_RULES,
  READ_RULE_MESSAGES,
  RULE_IDS,
  SELF_COMPARE,
  type RuleId,
} from "./check-test-junk-rules"

export type { RuleId } from "./check-test-junk-rules"

export type Finding = {
  readonly file: string
  readonly line: number
  readonly rule: RuleId
  readonly message: string
}

const EXCLUDED_DIRS: ReadonlySet<string> = new Set([".git", "node_modules", "dist", "build", "target", "__pycache__", ".venv", "vendor"])

const TEST_FILE_PATTERNS: readonly RegExp[] = [
  /\.(test|spec)\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/,
  /_test\.go$/,
  /(^|\/)test_[^/]*\.py$/,
  /(^|\/)[^/]*_test\.py$/,
  /\.rs$/,
]

const OPT_OUT = /test-junk-ok:[ \t]*([a-z-]+)[ \t]+\S/

function* walk(root: string): Generator<string> {
  if (statSync(root).isFile()) {
    yield root
    return
  }
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRS.has(entry.name)) yield* walk(join(root, entry.name))
    } else if (entry.isFile()) {
      yield join(root, entry.name)
    }
  }
}

function scanFile(file: string): readonly Finding[] {
  if (!TEST_FILE_PATTERNS.some(pattern => pattern.test(file))) return []
  const language = languageOf(file)
  if (language === undefined) return []
  const text = readFileSync(file, "utf8")
  // Rust unit tests live inside source files; only files declaring tests count.
  if (language === "rust" && !/#\[cfg\(test\)\]|#\[test\]/.test(text)) return []
  const lines = text.split("\n")
  const readVariables = collectReadVariables(lines, language)
  const findings: Finding[] = []
  lines.forEach((source, index) => {
    const report = (rule: RuleId, message: string): void => {
      if (OPT_OUT.exec(source)?.[1] !== rule) findings.push({ file, line: index + 1, rule, message })
    }
    for (const rule of LINE_RULES) {
      if (rule.languages.includes(language) && rule.pattern.test(source)) report(rule.rule, rule.message)
    }
    if (SELF_COMPARE[language].test(source)) {
      report("self-compare", "the expected value is the value under test; derive it from the input")
    }
    const grepped = greppedVariable(source, language)
    const kind = grepped === undefined ? undefined : readVariables.get(grepped)
    if (kind !== undefined) report(READ_RULE_MESSAGES[kind].rule, READ_RULE_MESSAGES[kind].message)
  })
  return findings
}

function gitFiles(paths: readonly string[]): readonly string[] | undefined {
  const listing = Bun.spawnSync(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...paths])
  if (!listing.success) {
    console.error(listing.stderr.toString().trim() || "error: could not enumerate Git files")
    return undefined
  }
  return [...new Set(listing.stdout.toString().split("\0"))]
    .filter(path => path !== "" && lstatSync(path, { throwIfNoEntry: false })?.isFile())
}

function main(argv: readonly string[]): number {
  const json = argv.includes("--json")
  const fromGit = argv.includes("--git-files")
  const paths = argv.filter(arg => arg !== "--json" && arg !== "--git-files")
  if (paths.length === 0) {
    console.error(`usage: ${basename(import.meta.path)} [--json] [--git-files] <file-or-dir>...`)
    return 2
  }
  for (const path of paths) {
    try {
      statSync(path)
    } catch {
      console.error(`error: ${path} does not exist`)
      return 2
    }
  }
  const files = fromGit ? gitFiles(paths) : paths.flatMap(path => [...walk(path)])
  if (files === undefined) return 2
  const findings = files.flatMap(scanFile)
  if (json) {
    console.log(JSON.stringify({ findings, rules: RULE_IDS }, null, 2))
  } else {
    for (const finding of findings) console.log(`${finding.file}:${finding.line} ${finding.rule} ${finding.message}`)
    console.log(findings.length === 0 ? "check-test-junk: no findings" : `check-test-junk: ${findings.length} finding(s)`)
  }
  return findings.length === 0 ? 0 : 1
}

if (import.meta.main) process.exit(main(process.argv.slice(2)))
