import { extensionOf, positionAt } from "../../core/source"
import type { SourceRule } from "../../rule"
import { imageTags, missingImageSource } from "./support/image-tags"
import { sheetExtensions, sourceExtensions, stripComments } from "./support/source-text"

export const brokenImage: SourceRule = {
	meta: { id: "broken-image", name: "Broken or placeholder image", category: "quality", severity: "warning", engine: "source", description: "An image tag has no statically usable source or source set.", fixHint: "Supply a real image source or remove the unused image element." },
	extensions: sourceExtensions,
	check: ({ file }) => {
		const ext = extensionOf(file.path)
		if (sheetExtensions.includes(ext)) return []
		const script = ["js", "jsx", "ts", "tsx", "mjs", "cjs"].includes(ext)
		const text = stripComments(file.text, script)
		return imageTags(text, script).filter(({ tag }) => missingImageSource(tag, ext)).map(({ tag, offset }) => ({
			...positionAt(file.text, offset),
			message: "Image has no source",
			snippet: tag.slice(0, 100),
		}))
	},
}
