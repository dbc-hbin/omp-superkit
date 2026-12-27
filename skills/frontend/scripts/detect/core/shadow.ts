import { parseColor, type Rgba } from "./color"
import { splitTop } from "./source"

export type ShadowLayer = {
	readonly inset: boolean
	readonly color: Rgba
	readonly x: number
	readonly y: number
	readonly blur: number
	readonly spread: number
}

/** Parses a computed box-shadow or text-shadow value into layers; `none` yields no layers. */
export function parseShadow(value: string): readonly ShadowLayer[] {
	if (value.trim() === "" || value.trim() === "none") return []
	return splitTop(value).flatMap((layer) => {
		const colorMatch = /(rgba?|color|oklab|oklch)\([^()]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/i.exec(layer)
		const color = (colorMatch ? parseColor(colorMatch[0]) : null) ?? { r: 0, g: 0, b: 0, a: 1 }
		const rest = colorMatch ? layer.replace(colorMatch[0], " ") : layer
		const lengths = [...rest.matchAll(/(-?\d*\.?\d+)(px)?(?=\s|$)/g)].map((m) => Number.parseFloat(m[1] ?? "0"))
		if (lengths.length < 2) return []
		return [{ inset: /\binset\b/.test(rest), color, x: lengths[0] ?? 0, y: lengths[1] ?? 0, blur: lengths[2] ?? 0, spread: lengths[3] ?? 0 }]
	})
}
