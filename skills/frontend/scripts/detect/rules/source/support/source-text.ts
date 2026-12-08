import { lineAt, positionAt } from "../../../core/source"
import type { SourceHit } from "../../../rule"

export const sourceExtensions = ["css", "scss", "sass", "less", "js", "jsx", "ts", "tsx", "mjs", "cjs", "vue", "svelte", "astro"]
export const sheetExtensions = ["css", "scss", "sass", "less"]
const blank = (text: string): string => text.replace(/[^\n\r]/g, " ")

export function stripComments(text: string, script: boolean): string {
	let out = ""
	let quote = ""
	for (let i = 0; i < text.length; i++) {
		const ch = text[i] ?? ""
		const next = text[i + 1]
		if (quote) {
			out += ch
			if (ch === "\\") out += text[++i] ?? ""
			else if (ch === quote) quote = ""
			continue
		}
		if (ch === '"' || ch === "'" || (script && ch === "`")) {
			quote = ch
			out += ch
		} else if (ch === "/" && next === "*") {
			const end = text.indexOf("*/", i + 2)
			const stop = end < 0 ? text.length : end + 2
			out += blank(text.slice(i, stop))
			i = stop - 1
		} else if (ch === "/" && next === "/" && text[i - 1] !== ":") {
			const end = text.indexOf("\n", i)
			const stop = end < 0 ? text.length : end
			out += blank(text.slice(i, stop))
			i = stop - 1
		} else if (text.startsWith("<!--", i)) {
			const end = text.indexOf("-->", i + 4)
			const stop = end < 0 ? text.length : end + 3
			out += blank(text.slice(i, stop))
			i = stop - 1
		} else out += ch
	}
	return out
}

export function sourceHit(text: string, offset: number, message: string, snippet = lineAt(text, offset)): SourceHit {
	return { ...positionAt(text, offset), message, snippet }
}
