import { ancestors, isRendered, px, styleOf } from "../../../core/page"
import type { ElementSnapshot, PageSnapshot } from "../../../types"

export const corners = ["top-left", "top-right", "bottom-right", "bottom-left"] as const
export const length = (value: string): number => px(value) ?? (value.trim() === "0" ? 0 : Number.NaN)
export const visible = (s: PageSnapshot, e: ElementSnapshot): boolean =>
	isRendered(s, e) &&
	[e, ...ancestors(s, e)].every(
		(a) => styleOf(a, "display") !== "none" && styleOf(a, "visibility") !== "hidden" && a.attributes["hidden"] === undefined,
	)
