import { fontSizePx, shortSnippet, styleOf } from "../../core/page"
import type { PageHit, PageRule } from "../../rule"
import type { ElementSnapshot, PageSnapshot } from "../../types"
import { visibleText } from "./support/text-context"

const genericFonts = ["serif", "sans-serif", "monospace", "cursive", "fantasy", "inherit", "initial", "unset", "revert"]
const platformFonts = ["system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "-apple-system", "blinkmacsystemfont", "segoe ui"]

const normalizeFont = (value: string): string => value.trim().replace(/^['"]|['"]$/g, "").replace(/\+/g, " ").replace(/\s+/g, " ").toLowerCase()
function primaryFont(element: ElementSnapshot): string {
	const stack = styleOf(element, "font-family")
	if (stack.includes("var(")) return ""
	const families = stack.match(/"[^"]*"|'[^']*'|[^,]+/g) ?? []
	return families.map(normalizeFont).find(f => f && !genericFonts.includes(f) && !platformFonts.includes(f)) ?? ""
}

function fontHits<T>(snapshot: PageSnapshot, read: (el: ElementSnapshot) => T, violation: (value: T) => string | null): PageHit[] {
	const seen = new Set<T>()
	return snapshot.elements.flatMap(element => {
		if (!visibleText(snapshot, element) || !element.ownText.trim()) return []
		const value = read(element)
		if (seen.has(value)) return []
		seen.add(value)
		const message = violation(value)
		return message ? [{ element, message, snippet: shortSnippet(element) }] : []
	})
}

export const designSystemFont: PageRule = {
	meta: {
		id: "design-system-font", name: "Font outside DESIGN.md", category: "quality", severity: "warning", engine: "page",
		description: "A text face is absent from the configured typography tokens.",
		fixHint: "Use a configured font token or add the intentional face to designTokens.fonts.",
	},
	check: ({ snapshot, config }) => {
		const allowed = config.designTokens?.fonts?.map(normalizeFont)
		if (!allowed?.length) return []
		return fontHits(snapshot, primaryFont, family =>
			!family || allowed.includes(family) ? null : `Font ${family} is outside configured tokens`)
	},
}

export const designSystemFontSize: PageRule = {
	meta: {
		id: "design-system-font-size", name: "Font size outside DESIGN.md", category: "quality", severity: "advisory", engine: "page",
		description: "A rendered font size is outside the configured type ramp.",
		fixHint: "Use a configured size token or add the intentional step to designTokens.fontSizes.",
	},
	check: ({ snapshot, config }) => {
		const allowed = config.designTokens?.fontSizes
		if (!allowed?.length) return []
		return fontHits(snapshot, fontSizePx, size =>
			size <= 0 || allowed.some(n => Math.abs(n - size) <= 0.5) ? null : `${size}px is outside configured type ramp`)
	},
}
