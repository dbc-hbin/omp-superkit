import { elementRule } from "../../rule"

export const brokenImage = elementRule({
	id: "broken-image", name: "Broken or placeholder image", severity: "warning",
	description: "An image has no usable source attribute.",
	fixHint: "Provide a real src or srcset, or remove the unused image element.",
	inspect(_snapshot, el) {
		if (el.tag !== "img") return
		const hasSource = Object.entries(el.attributes).some(([name, value]) =>
			/(?:^|[:-])(?:src|srcset)$/i.test(name.split(".")[0] ?? "")
			&& value.trim() !== "" && value.trim() !== "#")
		return hasSource ? undefined : "Image source is missing, empty or a placeholder"
	},
})
