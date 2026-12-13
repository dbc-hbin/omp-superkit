export interface ToolInfo {
	readonly name: string;
	readonly parameters?: unknown;
}

function supportsLanguage(schema: unknown, language: "py" | "js"): boolean {
	if (!schema || typeof schema !== "object") return false;
	if ("const" in schema && schema.const === language) return true;
	if ("enum" in schema && Array.isArray(schema.enum) && schema.enum.includes(language)) return true;
	const accepts = (branch: unknown) => supportsLanguage(branch, language);
	return ("anyOf" in schema && Array.isArray(schema.anyOf) && schema.anyOf.some(accepts))
		|| ("oneOf" in schema && Array.isArray(schema.oneOf) && schema.oneOf.some(accepts));
}

export function evalKernels(parameters: unknown) {
	// OMP returns its callable omptype schema here, not the provider's JSON object.
	const schema: unknown = typeof parameters === "function" && "toJsonSchema" in parameters
		&& typeof parameters.toJsonSchema === "function" ? parameters.toJsonSchema() : parameters;
	if (!schema || typeof schema !== "object" || !("properties" in schema)) return;
	const properties = schema.properties;
	if (!properties || typeof properties !== "object" || !("language" in properties)) return;
	const python = supportsLanguage(properties.language, "py");
	const js = supportsLanguage(properties.language, "js");
	if (python || js) return { python, js };
}

export const codeModeFooter = [
	"Use top-level calls when the host needs the outer result: human questions, native waits, session changes, attachments and plan or preview decisions (propose, resolve, reject). Use the direct tool when offered or outer bash for a mounted command. Never dispatch a decision inside eval. Respect turn restrictions (including AutoLearn) even if eval is visible. Never bypass a denial.",
	"</omp-code-mode>",
].join("\n");

/** OMP owns discovery, execution and the provider-visible tools. Only steer how to use them. */
export function codeModeGuidance(enabled: readonly ToolInfo[]): string {
	const kernels = evalKernels(enabled.find(tool => tool.name === "eval")?.parameters);
	if (!kernels) return "";
	const { python, js } = kernels;
	return [
		"<omp-code-mode>",
		'Use eval for ordinary tool calls starting with the first call on the first turn, even for a single read or search. Use await tool["name"](args) with advertised names and schemas. Return only what you need.',
		python && js
			? 'Use language="js" by default for all bridge calls. Use language="py" only when the work needs a Python library, API, or existing Python kernel state.'
			: `Use language="${js ? "js" : "py"}" for bridge calls.`,
		...(js ? [
			"In JS eval, create a fresh signal per operation and pass it in the second argument. Use AbortController or AbortSignal.any() to cancel unnecessary work. Settle cancelled calls, preserve required evidence and never race mutations.",
			...(enabled.some(tool => tool.name === "read")
				? ['JS read returns .text, not .content. Example: print((await tool["read"]({path: "README.md", i: "Reading project overview"}, {signal: AbortSignal.timeout(10000)})).text);']
				: ['JS example: await tool["name"](args, {signal: AbortSignal.timeout(10000)})']),
		] : []),
		...(enabled.some(tool => tool.name === "bash")
			? ['Read mounted command help with await tool.bash({"command": "<name> --help"}) inside eval.'] : []),
		...(enabled.some(tool => tool.name === "task") ? [
			"Async workers: await tool.task(args) in eval. For usage accounting, run blocking workers only via top-level task. If unavailable, never substitute eval.",
			...(python && process.platform === "win32" ? ["On Windows, finish the Python cell before passing kernel-defined tools to a worker via top-level task with `tools`. A running cell cannot serve those tools."] : []),
		] : []),
		"For Prewalk handoff, update the checklist via top-level todo if offered. Make the first authorized change via native edit/write or an outer bash write-class tool command, then resume eval.",
		codeModeFooter,
	].join("\n");
}
