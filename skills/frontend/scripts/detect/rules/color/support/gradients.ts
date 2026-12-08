import { parseColor, WHITE, type Rgba } from "../../../core/color"
import { ancestors, styleOf } from "../../../core/page"
import type { ElementSnapshot, PageSnapshot } from "../../../types"

export function splitLayers(value: string): readonly string[] {
	const parts: string[] = []
	let depth = 0
	let start = 0
	for (let i = 0; i < value.length; i++) {
		if (value[i] === "(") depth++
		if (value[i] === ")") depth--
		if (value[i] === "," && depth === 0) {
			parts.push(value.slice(start, i).trim())
			start = i + 1
		}
	}
	parts.push(value.slice(start).trim())
	return parts.filter(Boolean)
}

export type Stop = { readonly color: Rgba; readonly position: number | null; readonly raw: string }

export function gradientStops(value: string): readonly Stop[] {
	const out: Stop[] = []
	for (const layer of splitLayers(value)) {
		if (!/gradient\(/i.test(layer)) continue
		for (const raw of splitLayers(layer.slice(layer.indexOf("(") + 1, -1))) {
			const match = /^(rgba?|color|oklab|oklch)\([^()]*\)|^#[0-9a-f]{3,8}\b|^transparent\b|^(white|black)\b/i.exec(raw)
			if (!match) continue
			const literal = match[0].toLowerCase()
			const color = literal === "white" ? WHITE : literal === "black" ? { r: 0, g: 0, b: 0, a: 1 } : parseColor(literal)
			if (!color) continue
			const position = /(-?\d*\.?\d+)%/.exec(raw.slice(match[0].length))
			out.push({ color, raw, position: position ? Number(position[1]) / 100 : null })
		}
	}
	return out
}

export const colorDistance = (a: Rgba, b: Rgba): number => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b))
export const opacity = (el: ElementSnapshot): number => {
	const n = Number.parseFloat(styleOf(el, "opacity"))
	return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1
}
export const effectiveOpacity = (snapshot: PageSnapshot, el: ElementSnapshot): number =>
	[el, ...ancestors(snapshot, el)].reduce((v, node) => v * opacity(node), 1)
