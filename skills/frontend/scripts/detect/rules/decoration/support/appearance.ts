import { ancestors, isRendered, px, styleOf } from "../../../core/page"
import type { ElementSnapshot, PageSnapshot } from "../../../types"

export const corners = ["top-left", "top-right", "bottom-right", "bottom-left"] as const
export const length = (value: string): number => px(value) ?? (value.trim() === "0" ? 0 : Number.NaN)
export const visible = (s: PageSnapshot, e: ElementSnapshot): boolean =>
	isRendered(s, e) &&
	[e, ...ancestors(s, e)].every(
		(a) => styleOf(a, "display") !== "none" && styleOf(a, "visibility") !== "hidden" && a.attributes["hidden"] === undefined,
	)
export function splitTop(value: string, separator: RegExp = /,/): string[] {
	let depth = 0,
		start = 0
	const parts: string[] = []
	for (let i = 0; i < value.length; i++) {
		const c = value[i] ?? ""
		if (c === "(") depth++
		else if (c === ")") depth--
		else if (depth === 0 && separator.test(c)) {
			parts.push(value.slice(start, i).trim())
			start = i + 1
		}
	}
	parts.push(value.slice(start).trim())
	return parts.filter(Boolean)
}
