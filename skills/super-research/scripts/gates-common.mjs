/** Bind a single-code gate's registration and diagnostics together. report returns the count for capped gates. */
export function singleGate(code, inspect, skip) {
	function run(ctx) {
		const defects = []
		inspect(ctx, (node, message) => defects.push(ctx.defect(code, node, message)))
		return defects
	}
	return skip ? { codes: [code], skip, run } : { codes: [code], run }
}

export function headings(ctx, min, max) {
	return ctx.elements.map(({ node }) => node).filter(({ tag }) => /^h[1-6]$/.test(tag) && tag[1] >= min && tag[1] <= max)
}
