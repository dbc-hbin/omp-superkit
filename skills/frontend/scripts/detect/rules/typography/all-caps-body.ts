import { isHeading, styleOf } from "../../core/page"
import { elementRule } from "../../rule"
import { visibleText } from "./support/text-context"

function casedProseLength(text: string): number {
	const words = text.match(/\p{Cased}[\p{Cased}\p{M}]*/gu)
	return words?.join(" ").length ?? 0
}

export const allCapsBody = elementRule({
	id: "all-caps-body", name: "All-caps body text", severity: "warning",
	description: "Uppercase sentences lose the word shapes readers use to scan prose.",
	fixHint: "Set running copy in sentence case; keep uppercase for headings and short labels.",
	inspect(snapshot, e) {
		if (visibleText(snapshot, e) && !isHeading(e) && styleOf(e, "text-transform") === "uppercase" && casedProseLength(e.ownText) >= 80)
			return "Uppercase on 80 or more characters of cased body copy"
	},
})
