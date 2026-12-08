// report-tools-commands.mjs - one function per report-tools subcommand. Each returns
// { json | text, summary?, exitCode } and never exits the process; report-tools.mjs dispatches.

import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

import { CliError, parseArgs, readJsonFile, sessionDirFrom, writeJsonAtomic } from "./cli-support.mjs"
import { REPAIR_DEFAULTS } from "./contracts.mjs"
import { parseLineageMode, parsePalette, renderDesignSpec } from "./design-spec.mjs"
import { verifyFidelity } from "./fidelity-receipts.mjs"
import { extractFromHtml, extractFromPath, fetchHtml } from "./format-extract.mjs"
import { checkLayout } from "./gates-layout.mjs"
import { checkStatic } from "./gates-static.mjs"
import { parseHtml } from "./html-lite.mjs"
import { buildProbeSource } from "./layout-probe.mjs"
import * as outcome from "./outcome.mjs"
import { createTracker, decide, deserializeState, isArtifactOk, serializeState } from "./repair-tracker.mjs"

const SEVERITY_ORDER = { blocker: 0, major: 1, minor: 2 }

function visualRequirement(args, source) {
	const explicit = args.flags["visual-requirement"]
	if (explicit === "required" || explicit === "not_applicable" || explicit === "blocked_capability") return explicit
	if (/<(?:table|ol|ul|svg|img|figure|mermaid)\b/i.test(source)) return "required"
	const prose = source.replace(/<[^>]+>/g, " ").replace(/\[S\d+\]|\[Source\s*\d+\]/gi, " ")
	return /(?:\b\d+(?:\.\d+)?\s*%?|\b(?:trend|comparison|architecture|process|timeline|dependency|flow|structure|distribution|rate|count|ratio)\b)/i.test(prose)
		? "required"
		: "not_applicable"
}

function readText(path) {
	try {
		return readFileSync(path, "utf8")
	} catch (error) {
		throw new CliError(`cannot read ${path}: ${error.code ?? error.message}`)
	}
}

function nowFrom(flags) {
	if (flags.now === undefined) return new Date()
	const date = new Date(flags.now)
	if (Number.isNaN(date.getTime())) throw new CliError("--now requires an ISO timestamp")
	return date
}

export function runCheck(argv) {
	const args = parseArgs(argv, { repeatable: ["require-section"] })
	const reportPath = args.positionals[0]
	if (!reportPath) throw new CliError("usage: check <report.html> --design-spec <design-spec.md> [--layout <boxes.json>] [--visual-requirement <auto|required|not_applicable|blocked_capability>] [--require-section <regex>]... [--max-defects N]")
	const specText = readText(args.required("design-spec"))
	const source = readText(reportPath)
	const doc = parseHtml(source)
	const requireSections = (args.flags["require-section"] ?? []).map((source) => new RegExp(source, "i"))
	const result = checkStatic(doc, {
		palette: parsePalette(specText),
		lineageMode: parseLineageMode(specText),
		requireSections,
		visualRequirement: visualRequirement(args, source),
		baseDir: dirname(resolve(reportPath)),
	})
	const defects = [...result.defects]
	const gatesRun = [...result.gatesRun]
	let layout = "not_run"
	if (args.flags.layout !== undefined) {
		const layoutResult = checkLayout(readJsonFile(args.flags.layout))
		defects.push(...layoutResult.defects)
		gatesRun.push("layout")
		layout = layoutResult.defects.some((d) => d.severity === "blocker") ? "fail" : "pass"
	}
	defects.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || (a.line ?? 0) - (b.line ?? 0) || a.code.localeCompare(b.code))
	const counts = { blocker: 0, major: 0, minor: 0, total: defects.length }
	for (const defect of defects) counts[defect.severity] += 1
	const max = args.int("max-defects", 200)
	const status = counts.blocker > 0 ? "fail" : "pass"
	const exitCode = status === "fail" ? 1 : 0
	return {
		json: { command: "check", status, exitCode, layout, defects: defects.slice(0, max), counts, gatesRun, gatesSkipped: result.gatesSkipped },
		summary: `check: ${status.toUpperCase()} - ${counts.blocker} blocker, ${counts.major} major, ${counts.minor} minor; layout ${layout}`,
		exitCode,
	}
}

export function runLayoutProbe(argv) {
	const args = parseArgs(argv, { booleans: ["json"] })
	const source = buildProbeSource({ cap: args.int("cap", 400), root: args.flags.root ?? "main, article" })
	return args.flags.json ? { json: { command: "layout-probe", source }, exitCode: 0 } : { text: source, exitCode: 0 }
}

export function runRepairDecide(argv) {
	const args = parseArgs(argv)
	const statePath = args.required("state")
	const now = nowFrom(args.flags)
	const defectsInput = readJsonFile(args.required("defects"))
	const defects = Array.isArray(defectsInput) ? defectsInput : defectsInput.defects
	if (!Array.isArray(defects)) throw new CliError("--defects must be a JSON array or a check result with a defects array")
	const target = repairTarget(args.flags)
	const state = existsSync(statePath)
		? deserializeState(readText(statePath))
		: createTracker({
				maxAttempts: args.int("max-attempts", REPAIR_DEFAULTS.maxAttempts),
				plateauLimit: args.int("plateau-limit", REPAIR_DEFAULTS.plateauLimit),
				wallClockMs: args.int("wall-clock-ms", REPAIR_DEFAULTS.wallClockMs),
				startedAt: now,
			})
	if (state.format && state.format !== target?.format) throw new CliError(`repair tracker belongs to ${state.format}; use a separate state file for each format`)
	// Fail closed: deliver-on-exhaustion needs proof of a usable artifact (bytes and renders).
	const artifactOk =
		args.flags["artifact-bytes"] !== undefined && args.flags.renders !== undefined
			? isArtifactOk({ bytes: Number(args.flags["artifact-bytes"]), renders: Number(args.flags.renders) })
			: false
	const { state: next, decision } = decide(state, defects, now, { artifactOk })
	if (target) {
		next.format = target.format
		recordRepair(target, next, decision)
	}
	writeFileSync(statePath, serializeState(next))
	const exitCode = decision.action === "block" ? 1 : 0
	return { json: { command: "repair decide", decision }, summary: `repair: ${decision.action}${decision.reason ? ` (${decision.reason})` : ""}`, exitCode }
}

function repairTarget(flags) {
	const dir = flags["session-dir"] ?? process.env.SESSION_DIR
	if (!dir) return
	const file = join(resolve(dir), outcome.MANIFEST_FILENAME)
	if (!existsSync(file)) return
	const manifest = outcome.readManifest(file)
	const format = flags.format ?? (manifest.deliverables.length === 1 ? manifest.deliverables[0].format : undefined)
	if (!manifest.deliverables.some((row) => row.format === format)) throw new CliError("--format must select one of this outcome's deliverables")
	return { file, manifest, format }
}

function recordRepair({ file, manifest, format }, state, decision) {
	const repair = { format, attempts: state.attempts.length, action: decision.action, reason: decision.reason }
	const deliverables = manifest.deliverables.map((row) => {
		if (row.format !== format) return row
		const next = { ...row }
		if (decision.action === "deliver") delete next.outstandingRepair
		else next.outstandingRepair = decision.action
		return next
	})
	const residualDefects = manifest.residualDefects.filter((defect) => defect.format !== format)
	for (const defect of decision.residual) residualDefects.push({ ...defect, format, message: defect.message ?? defect.code })
	outcome.writeManifest(file, outcome.reviseManifest(manifest, { repair, residualDefects, deliverables }))
}

function manifestPath(flags) {
	return join(sessionDirFrom(flags), outcome.MANIFEST_FILENAME)
}

export function runOutcome(argv) {
	const [sub, ...rest] = argv
	const args = parseArgs(rest, { booleans: ["json"] })
	const file = sub === "state" ? null : manifestPath(args.flags)
	switch (sub) {
		case "init": {
			const promised = args.required("promised").split(",").map((s) => s.trim()).filter(Boolean)
			let manifest = outcome.initManifest({ sessionDir: sessionDirFrom(args.flags), promised, lane: args.flags.lane ?? null, now: nowFrom(args.flags) })
			try {
				outcome.writeManifest(file, manifest, { createOnly: true })
			} catch (error) {
				if (error.code !== "EEXIST") throw error
				const existing = outcome.readManifest(file)
				const promises = new Set(existing.deliverables.filter((row) => row.promised).map((row) => row.format))
				if (existing.sessionDir !== manifest.sessionDir || existing.lane !== manifest.lane || promises.size !== manifest.deliverables.length || manifest.deliverables.some((row) => !promises.has(row.format))) {
					throw new CliError("existing research outcome has different initial settings; resume it using its original promises")
				}
				manifest = existing
			}
			return { json: { command: "outcome init", path: file, deliverables: manifest.deliverables }, exitCode: 0 }
		}
		case "set": {
			const [format, status] = args.positionals
			if (!format || !status) throw new CliError("usage: outcome set <format> <status> [--path p] [--reason r] [--pages n]")
			const manifest = outcome.readManifest(file)
			const detail = {}
			if (args.flags.path !== undefined) {
				detail.path = resolve(args.flags.path)
				if (existsSync(detail.path)) detail.bytes = statSync(detail.path).size
			}
			if (args.flags.reason !== undefined) detail.reason = args.flags.reason
			if (args.flags.pages !== undefined) detail.pages = args.int("pages")
			outcome.writeManifest(file, outcome.setDeliverable(manifest, format, status, { ...detail, now: nowFrom(args.flags) }))
			return { json: { command: "outcome set", format, status }, exitCode: 0 }
		}
		case "gate": {
			const [gate, status] = args.positionals
			if (!gate || !status) throw new CliError("usage: outcome gate <static|layout|visual|proofread> <pass|fail|not_run>")
			outcome.writeManifest(file, outcome.setGate(outcome.readManifest(file), gate, status))
			return { json: { command: "outcome gate", gate, status }, exitCode: 0 }
		}
		case "render": {
			const [path] = args.positionals
			if (!path) throw new CliError("usage: outcome render <path> --page N")
			outcome.writeManifest(file, outcome.addRender(outcome.readManifest(file), resolve(path), args.int("page")))
			return { json: { command: "outcome render", path: resolve(path) }, exitCode: 0 }
		}
		case "state": {
			const deliverable = args.required("deliverable")
			const sibling = join(dirname(resolve(deliverable)), outcome.MANIFEST_FILENAME)
			const dir = args.flags["session-dir"] ?? process.env.SESSION_DIR
			const candidate = dir ? join(resolve(dir), outcome.MANIFEST_FILENAME) : sibling
			const manifest = existsSync(candidate) ? outcome.readManifest(candidate) : null
			const state = outcome.deliverableState(resolve(deliverable), manifest)
			return { json: { command: "outcome state", state }, summary: `state: ${state}`, exitCode: 0 }
		}
		case "verify": {
			const result = outcome.verifyOutcome(file, outcome.readManifest(file))
			return { json: { command: "outcome verify", ...result }, summary: `verify: ${result.ok ? "OK" : `${result.problems.length} problem(s)`}`, exitCode: result.ok ? 0 : 1 }
		}
		case "finish": {
			const manifest = outcome.readManifest(file)
			const result = outcome.verifyOutcome(file, manifest)
			if (!result.ok) {
				return { json: { command: "outcome finish", ...result }, summary: `finish: ${result.problems.length} delivery problem(s); outcome not changed`, exitCode: 1 }
			}
			const ledgerPath = args.flags.ledger ?? join(sessionDirFrom(args.flags), "sources-ledger.md")
			const now = nowFrom(args.flags)
			const facts = outcome.briefingFacts(manifest, existsSync(ledgerPath) ? readText(ledgerPath) : "", now)
			manifest.finishedAt ??= now.toISOString()
			manifest.elapsedMinutes = facts.minutes
			manifest.sources = { total: facts.sources, domains: facts.domains }
			outcome.writeManifest(file, manifest)
			return { json: { command: "outcome finish", finishedAt: manifest.finishedAt, elapsedMinutes: facts.minutes, sources: manifest.sources, editions: result.editions }, exitCode: 0 }
		}
		case "briefing": {
			const manifest = outcome.readManifest(file)
			const ledgerPath = args.flags.ledger ?? join(sessionDirFrom(args.flags), "sources-ledger.md")
			const ledger = existsSync(ledgerPath) ? readText(ledgerPath) : ""
			const now = nowFrom(args.flags)
			const fidelity = verifyFidelity(dirname(file), manifest)
			if (args.flags.json) return { json: { command: "outcome briefing", ...outcome.briefingFacts(manifest, ledger, now), fidelity }, exitCode: 0 }
			const status = [
				...fidelity.editions.map((edition) => `${edition.format} ${edition.fidelity}`),
				...fidelity.problems.map((problem) => `${problem.format} unverified (${problem.code})`),
			]
			return { text: `${outcome.buildBriefing(manifest, ledger, now)}\n- Edition fidelity: ${status.join(", ") || "no delivered editions"}.`, exitCode: 0 }
		}
		default:
			throw new CliError("usage: outcome <init|set|gate|render|state|verify|finish|briefing> ...")
	}
}

export async function runFormatExtract(argv) {
	const args = parseArgs(argv, { booleans: ["from-url"] })
	const [reference] = args.positionals
	if (!reference) throw new CliError("usage: format-extract <reference> --out <design-spec.md> [--from-url]")
	const out = args.required("out")
	let extract
	try {
		extract = args.flags["from-url"] ? extractFromHtml(await fetchHtml(reference), { origin: reference }) : extractFromPath(reference)
	} catch (error) {
		// An unsupported, unreadable, or unreachable reference is an input problem (exit 2), not a gate result.
		throw new CliError(`format-extract ${reference}: ${error.message}`)
	}
	writeJsonAtomic(`${out}.extract.json`, { ...extract, tokens: { light: Object.fromEntries(extract.tokens?.light ?? []), dark: Object.fromEntries(extract.tokens?.dark ?? []) } })
	writeFileSync(out, renderDesignSpec(extract))
	return { json: { command: "format-extract", out: resolve(out), origin: extract.origin, lineageMode: extract.lineageMode, notes: extract.notes ?? [] }, summary: `format-extract: wrote ${out}`, exitCode: 0 }
}
