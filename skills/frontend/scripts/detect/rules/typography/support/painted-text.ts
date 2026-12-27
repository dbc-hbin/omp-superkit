import { ancestors, childrenOf, descendants, fontSizePx } from "../../../core/page"
import type { ElementSnapshot, PageSnapshot } from "../../../types"
import { drawnEnlargement } from "./drawn-enlargement"
import { fadesOutForGood } from "./fading-text"
import { declaredMockup } from "../../color/support/mockup-roots"

export function textPainted(s: PageSnapshot, e: ElementSnapshot): boolean {
	if ([e, ...ancestors(s, e)].some(n => fadesOutForGood(s, n))) return false
	if (declaredMockup(s, e)) return false
	for (const a of ancestors(s, e)) {
		if (a.tag === "details" && a.attributes["open"] === undefined) {
			const summary = childrenOf(s, a).find(n => n.tag === "summary")
			if (!summary || ![e, ...ancestors(s, e)].some(n => n.index === summary.index)) return false
		}
	}
	if (fontSizePx(e) <= 1) {
		const size = (n: ElementSnapshot): number | null => {
			const scale = drawnEnlargement(s, n)
			return scale === null ? null : fontSizePx(n) * scale
		}
		const own = size(e)
		if (own !== null && own <= 1 && ![...descendants(s, e)].some(n => {
			const drawn = size(n)
			return n.ownText !== "" && (drawn === null || drawn > 1)
		})) return false
	}
	return true
}
