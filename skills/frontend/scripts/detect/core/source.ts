export const extensionOf = (path: string): string => (/\.([a-z0-9]+)$/i.exec(path)?.[1] ?? "").toLowerCase()

/** 1-based line and column of a string offset. */
export function positionAt(text: string, offset: number): { readonly line: number; readonly column: number } {
	let line = 1
	let lineStart = 0
	for (let i = 0; i < offset && i < text.length; i++) {
		if (text.charCodeAt(i) === 10) {
			line++
			lineStart = i + 1
		}
	}
	return { line, column: offset - lineStart + 1 }
}

/** Split computed CSS only outside functions, e.g. rgb() in a gradient or shadow. */
export function splitTop(value: string, separator: RegExp = /,/): string[] {
	let depth = 0,
		start = 0
	const parts: string[] = []
	for (let i = 0; i < value.length; i++) {
		const c = value[i] ?? ""
		if (c === "(") depth++
		else if (c === ")") depth--
		else if (depth === 0 && separator.test(c)) {
			parts.push(value.slice(start, i).trim())
			start = i + 1
		}
	}
	parts.push(value.slice(start).trim())
	return parts.filter(Boolean)
}

/** Read a keyframes body from immediately after its opening brace. */
export function keyframesBody(text: string, start: number): string {
	let depth = 1
	let end = start
	while (end < text.length && depth > 0) {
		if (text[end] === "{") depth++
		if (text[end] === "}") depth--
		end++
	}
	return text.slice(start, end - 1)
}
