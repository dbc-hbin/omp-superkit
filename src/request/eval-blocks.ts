import type { EvalPairs } from "./eval-output";
import { payloadObject, rewriteArray, rewriteField } from "./request-tools";

type Block = Record<string, unknown>;

export function rewriteBlockEval(
	body: Block,
	kind: "anthropic" | "bedrock" | "google",
	pairs: EvalPairs,
): Block {
	const google = kind === "google";
	const anthropic = kind === "anthropic";
	const idKey = kind === "bedrock" ? "toolUseId" : "id";
	const resultIdKey = anthropic ? "tool_use_id" : idKey;
	const resultKey = google ? "functionResponse" : "toolResult";

	function rewrite(block: Block, role: unknown): Block {
		const call = anthropic ? (block.type === "tool_use" ? block : undefined)
			: payloadObject(block[google ? "functionCall" : "toolUse"]);
		const result = anthropic ? (block.type === "tool_result" ? block : undefined)
			: payloadObject(block[resultKey]);
		if (call) {
			if (!result && role === (google ? "model" : "assistant")) pairs.call(call[idKey], call.name);
			return block;
		}
		if (!result || role !== "user") return block;
		const id = result[resultIdKey];
		const text = (value: unknown) => typeof value === "string" ? pairs.result(id, value) : value;
		if (google) {
			const response = payloadObject(result.response);
			if (result.name !== "eval" || result.parts !== undefined || !response || Object.keys(response).length !== 1) return block;
			return rewriteField(block, resultKey, () =>
				rewriteField(result, "response", () => rewriteField(response, "output", text)));
		}
		if (anthropic && result.id !== undefined && result.id !== id) return block;
		if (anthropic && result.is_error !== undefined && result.is_error !== false) return block;
		if (!anthropic && result.status !== undefined && result.status !== "success") return block;
		const next = rewriteField(result, "content", content => {
			if (anthropic && typeof content === "string") return text(content);
			if (!Array.isArray(content) || content.length !== 1) return content;
			return rewriteArray(content, item => {
				const part = payloadObject(item);
				if (!part || (anthropic ? part.type !== "text" : Object.keys(part).length !== 1)) return item;
				return rewriteField(part, "text", text);
			});
		});
		return anthropic ? next : rewriteField(block, resultKey, () => next);
	}

	return rewriteField(body, google ? "contents" : "messages", messages => rewriteArray(messages, item => {
		const message = payloadObject(item);
		if (!message) return item;
		return rewriteField(message, google ? "parts" : "content", parts => rewriteArray(parts, part => {
			const block = payloadObject(part);
			return block ? rewrite(block, message.role) : part;
		}));
	}));
}
