export const sheetExtensions = ["css", "scss", "sass", "less"]
export const sourceExtensions = [...sheetExtensions, "js", "jsx", "ts", "tsx", "mjs", "cjs", "vue", "svelte", "astro"]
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
			continue
		}
		const close = ch === "/" && next === "*" ? "*/"
			: ch === "/" && next === "/" && text[i - 1] !== ":" ? "\n"
			: text.startsWith("<!--", i) ? "-->" : null
		if (!close) {
			out += ch
			continue
		}
		const end = text.indexOf(close, i + (close === "-->" ? 4 : 2))
		const stop = end < 0 ? text.length : end + close.length
		out += blank(text.slice(i, stop))
		i = stop - 1
	}
	return out
}
