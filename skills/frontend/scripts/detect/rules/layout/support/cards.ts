import { effectiveBackground, parentOf, styleOf } from "../../../core/page"
import { blend, contrastRatio, parseColor, WHITE } from "../../../core/color"
import { parseShadow } from "../../../core/shadow"
import type { ElementSnapshot, PageSnapshot } from "../../../types"
import { borders } from "./geometry"

const shadowLayers = (el: ElementSnapshot) => parseShadow(styleOf(el, "box-shadow")).filter((s) => s.color.a >= 0.05)

export function fillDiffers(s: PageSnapshot, el: ElementSnapshot): boolean {
	if (!["none", ""].includes(styleOf(el, "background-image"))) return true
	const fill = parseColor(styleOf(el, "background-color"))
	if (!fill || fill.a === 0) return false
	const p = parentOf(s, el)
	const under = p ? effectiveBackground(s, p) : WHITE
	const shown = blend(fill, under)
	return Math.max(Math.abs(shown.r - under.r), Math.abs(shown.g - under.g), Math.abs(shown.b - under.b)) > 3
}

export function cardLike(s: PageSnapshot, el: ElementSnapshot): boolean {
	if (/^(a|button|label|input|select|textarea|img|video|canvas|picture|svg|path|span|code|pre)$/.test(el.tag)) return false
	const layers = shadowLayers(el)
	const shadow = layers.some((l) => l.x !== 0 || l.y !== 0 || l.blur > 0 || l.spread !== 0)
	const rounded = ["top-left", "top-right", "bottom-right", "bottom-left"].some((c) => Number.parseFloat(styleOf(el, `border-${c}-radius`)) > 0)
	if (!shadow && !rounded) return false
	const p = parentOf(s, el)
	const under = p ? effectiveBackground(s, p) : WHITE
	const ink = parseColor(styleOf(el, "color"))
	const canJudge = ink !== null && contrastRatio(blend(ink, under), under) >= 3
	const sides = borders(el).map((visible, i) => {
		const side = ["top", "right", "bottom", "left"][i] ?? "top"
		const color = parseColor(styleOf(el, `border-${side}-color`))
		if (!visible || !canJudge || !color) return visible
		const edge = blend(color, effectiveBackground(s, el))
		return Math.max(Math.abs(edge.r - under.r), Math.abs(edge.g - under.g), Math.abs(edge.b - under.b)) >= 8
	})
	for (const l of layers.filter((l) => !l.inset)) {
		const spread = l.spread + l.blur / 2
		for (const [i, reach] of [spread - l.y, spread + l.x, spread + l.y, spread - l.x].entries()) if (reach >= 1) sides[i] = true
	}
	return sides.filter(Boolean).length >= 3 || fillDiffers(s, el)
}
