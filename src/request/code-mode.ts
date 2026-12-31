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
	"Top-level only: questions, native waits, session changes, attachments and decisions (propose, resolve, reject). Use the direct tool when offered or outer bash for a mounted command. Never dispatch a decision inside eval or bypass denials or turn limits (including AutoLearn).",
	"</omp-code-mode>",
].join("\n");

/** OMP owns discovery, execution and the provider-visible tools. Only steer how to use them. */
export function codeModeGuidance(enabled: readonly ToolInfo[], cached = false): string {
	const kernels = evalKernels(enabled.find(tool => tool.name === "eval")?.parameters);
	if (!kernels) return "";
	const { python, js } = kernels;
	const has = (name: string) => enabled.some(tool => tool.name === name);
	const kernelsLabel = cached ? "current catalog only" : [js && 'language="js"', python && 'language="py"'].filter(Boolean).join(" or ");
	return [
		"<omp-code-mode>",
		`If using Eval (${kernelsLabel}): await tool["name"](args). Keep raw results in-kernel; print relevant lines/diffs with locations, errors, warnings and omissions. Retrieve only missing ranges.`,
		(js || cached) && "JS: pass a fresh {signal} as second argument; settle cancellations. Never race writes.",
		has("bash") && "Mounted help: <name> --help.",
		has("task") && "Async: await tool.task(args) if listed. Blocking workers require top-level task.",
		has("task") && (python || cached) && process.platform === "win32" && "On Windows, finish the Python cell before passing kernel-defined tools to a worker via top-level task with `tools`. A running cell cannot serve those tools.",
		"Prewalk: top-level todo if offered; first authorized change via native edit/write or outer bash write command.",
		codeModeFooter,
	].filter(Boolean).join("\n");
}
