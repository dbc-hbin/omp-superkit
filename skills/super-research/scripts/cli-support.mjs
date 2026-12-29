// cli-support.mjs - argument parsing, typed usage errors, exit-code mapping, and JSON file IO
// shared by every report-tools subcommand. node: builtins only.

import { linkSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"

/** A usage or input error: always exit code 2. */
export class CliError extends Error {
	constructor(message) {
		super(message)
		this.name = "CliError"
	}
}

export function sessionDirFrom(flags) {
	const dir = flags["session-dir"] ?? process.env.SESSION_DIR
	if (!dir) throw new CliError("--session-dir is required (or set SESSION_DIR)")
	return resolve(dir)
}

const IO_CODES = new Set(["ENOENT", "EACCES", "EBUSY", "EISDIR", "ENOTDIR", "EPERM"])

/** 0 pass, 1 semantic failure (result.exitCode), 2 usage or IO error. */
export function exitCodeFor(resultOrError) {
	if (resultOrError instanceof CliError) return 2
	if (resultOrError instanceof Error) return IO_CODES.has(resultOrError.code) ? 2 : 1
	return resultOrError?.exitCode === 1 ? 1 : 0
}

/**
 * Parse `--name value`, `--name=value`, boolean flags, and repeatable flags.
 * @param {readonly string[]} argv
 * @param {{ repeatable?: string[], booleans?: string[] }} spec
 */
export function parseArgs(argv, { repeatable = [], booleans = [] } = {}) {
	const repeat = new Set(repeatable)
	const bools = new Set(booleans)
	const positionals = []
	const flags = {}
	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index]
		if (!arg.startsWith("--")) {
			positionals.push(arg)
			continue
		}
		const eq = arg.indexOf("=")
		const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq)
		let value
		if (bools.has(name) && eq === -1) value = true
		else if (eq !== -1) value = arg.slice(eq + 1)
		else {
			value = argv[index + 1]
			if (value === undefined || value.startsWith("--")) throw new CliError(`--${name} requires a value`)
			index += 1
		}
		if (repeat.has(name)) flags[name] = [...(flags[name] ?? []), value]
		else flags[name] = value
	}
	return {
		positionals,
		flags,
		/** @param {string} name @param {number} [fallback] */
		int(name, fallback) {
			if (flags[name] === undefined) {
				if (fallback === undefined) throw new CliError(`--${name} is required`)
				return fallback
			}
			const parsed = Number(flags[name])
			if (!Number.isInteger(parsed) || parsed <= 0) throw new CliError(`--${name} requires a positive integer`)
			return parsed
		},
		/** @param {string} name */
		required(name) {
			const value = flags[name]
			if (value === undefined || value === true) throw new CliError(`--${name} is required`)
			return value
		},
	}
}

export function readText(path) {
	try {
		return readFileSync(path, "utf8")
	} catch (error) {
		throw new CliError(`cannot read ${path}: ${error.code ?? error.message}`)
	}
}

/** Read and parse a JSON file; a missing or malformed file is a CliError naming the path. */
export function readJsonFile(path) {
	const text = readText(path)
	try {
		return JSON.parse(text)
	} catch (error) {
		throw new CliError(`${path} is not valid JSON: ${error.message}`)
	}
}

const REPLACE_TIMEOUT_MS = 5000
const REPLACE_RETRY_MS = 20

/**
 * Rename temp over path. Windows refuses while any process has path open (EPERM) or temp open
 * without delete sharing (EBUSY). The system can hold a just-written file for about a second, so wait
 * it out. A lasting denial looks the same and surfaces unchanged after the timeout.
 */
function replaceFile(temp, path) {
	const deadline = performance.now() + REPLACE_TIMEOUT_MS
	for (;;) {
		try {
			renameSync(temp, path)
			return
		} catch (error) {
			const held = process.platform === "win32" && (error.code === "EPERM" || error.code === "EBUSY")
			if (!held || performance.now() >= deadline) throw error
		}
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, REPLACE_RETRY_MS)
	}
}

/** Publish complete JSON from a sibling temp file. A hard link makes creation exclusive. */
export function writeJsonAtomic(path, value, { createOnly = false, indent = 2 } = {}) {
	const temp = join(dirname(path), `.${basename(path)}.${process.pid}.${Date.now()}.tmp`)
	try {
		writeFileSync(temp, `${JSON.stringify(value, null, indent)}\n`)
		if (createOnly) {
			linkSync(temp, path)
			unlinkSync(temp)
		} else replaceFile(temp, path)
	} catch (error) {
		try {
			rmSync(temp, { force: true })
		} catch (cleanupError) {
			error.message += `; temporary file cleanup failed: ${cleanupError.message}`
		}
		throw error
	}
}

/** Print a result: JSON on stdout, one summary line on stderr. */
export function emit(result, { stdout = process.stdout, stderr = process.stderr } = {}) {
	if (typeof result.text === "string") stdout.write(result.text.endsWith("\n") ? result.text : `${result.text}\n`)
	else stdout.write(`${JSON.stringify(result.json ?? result, null, 2)}\n`)
	if (result.summary) stderr.write(`${result.summary}\n`)
}
