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

export function evalCatalog(description: unknown, parameters: unknown) {
	if (typeof description !== "string" || !description.startsWith("One cell per call;") || !evalKernels(parameters)) return;
	return /^Session tool names: ([^\r\n]+)\.$/m.exec(description)?.[1]?.split(", ");
}

export const codeModeFooter = [
	"Use top-level calls when the host needs the outer result: human questions, native waits, session changes, attachments and plan or preview decisions (propose, resolve, reject). Use the direct tool when offered or outer bash for a mounted command. Never dispatch a decision inside eval. Respect turn restrictions (including AutoLearn) even if eval is visible. Never bypass a denial.",
	"</omp-code-mode>",
].join("\n");

/** OMP owns discovery, execution and the provider-visible tools. Only steer how to use them. */
export function codeModeGuidance(enabled: readonly ToolInfo[], preset?: string, cached = false): string {
	const kernels = evalKernels(enabled.find(tool => tool.name === "eval")?.parameters);
	if (!kernels) return "";
	const { python, js } = kernels;
	const bash = enabled.some(tool => tool.name === "bash");
	const language = python && js
		? 'Use language="js" by default for all bridge calls. Use language="py" only when the work needs a Python library, API, or existing Python kernel state.'
		: `Use language="${js ? "js" : "py"}" for bridge calls.`;
	const routing = preset?.startsWith("deepseek-")
		? "Your first ordinary tool call MUST be eval, even for a single read or search. Reassess each later operation independently. Use eval for batches, repeated queries, large outputs and data processing."
			+ (bash ? " Prefer an available eval kernel over inline Python or JavaScript in bash. For later simple commands, builds or tests with small output, call bash directly only if offered as a top-level tool." : "")
		: "Use eval for ordinary tool calls from the first turn, even a single read or search.";
	return [
		"<omp-code-mode>",
		...(cached ? ["Apply this block only when Eval is callable. Use only tools in its current catalog."] : []),
		`${routing} Use await tool["name"](args) with advertised schemas. Batch independent reads, filter and compare in the kernel. Keep raw results there for follow-up; print only needed evidence with source locations, including errors, missing results and truncation.`,
		cached
			? "Use the language offered by the current Eval schema. If both are offered, prefer JavaScript unless Python libraries or existing Python state are needed."
			: language,
		...(js || cached ? [
			"In JS eval, create a fresh signal per operation and pass it in the second argument. Use AbortController or AbortSignal.any() to cancel unnecessary work. Settle cancelled calls, preserve required evidence and never race mutations.",
			...(enabled.some(tool => tool.name === "read")
				? ['JS read returns .text, not .content. Example: const path="README.md:1-8:raw", r=await tool["read"]({path,i:"Reading project title"},{signal:AbortSignal.timeout(10000)}); print(path, r.text.match(/^# .+$/m)?.[0] ?? r.text);']
				: ['JS example: await tool["name"](args, {signal: AbortSignal.timeout(10000)})']),
		] : []),
		...(bash
			? ['Read mounted command help with await tool.bash({"command": "<name> --help"}) inside eval.'] : []),
		...(enabled.some(tool => tool.name === "task") ? [
			cached
				? "Dispatch asynchronous workers through Eval only if its current catalog lists task. Run blocking workers only through an available top-level task."
				: "Async workers: await tool.task(args) in eval. For usage accounting, run blocking workers only via top-level task. If unavailable, never substitute eval.",
			...((python || cached) && process.platform === "win32" ? ["On Windows, finish the Python cell before passing kernel-defined tools to a worker via top-level task with `tools`. A running cell cannot serve those tools."] : []),
		] : []),
		"For Prewalk handoff, update the checklist via top-level todo if offered. Make the first authorized change via native edit/write or an outer bash write-class tool command, then resume eval.",
		codeModeFooter,
	].join("\n");
}
