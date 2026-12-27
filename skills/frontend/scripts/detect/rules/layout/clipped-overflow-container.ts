import { elementRule } from "../../rule"
import { clippedChild } from "./support/clipping"

export const clippedOverflowContainer = elementRule({
	id: "clipped-overflow-container", name: "Positioned child clipped by overflow container", severity: "advisory",
	description: "A container cuts off a positioned menu, tooltip, or dialog that needs to escape it.",
	fixHint: "Render the popup outside the clipping box or remove the clip from its containing block.",
	inspect(snapshot, el) {
		const child = clippedChild(snapshot, el)
		return child ? `${el.selector} clips positioned popup ${child.selector}.` : undefined
	},
})
