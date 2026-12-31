import type { EvalPairs } from "./eval-output";
import { payloadObject, rewriteArray, rewriteField } from "./request-tools";

type Message = Record<string, unknown>;

export function rewriteKiroEval(body: Message, pairs: EvalPairs): Message {
	function rewriteResult(value: unknown): unknown {
		const result = payloadObject(value);
		if (result?.status !== "success") return value;
		const content = result.content;
		const part = Array.isArray(content) && content.length === 1 ? payloadObject(content[0]) : undefined;
		if (typeof part?.text !== "string" || Object.keys(part).length !== 1) return value;
		const text = pairs.result(result.toolUseId, part.text);
		return text === part.text ? value : { ...result, content: [{ ...part, text }] };
	}

	function rewriteInput(input: Message): Message {
		const context = payloadObject(input.userInputMessageContext);
		if (!context) return input;
		return rewriteField(input, "userInputMessageContext", () =>
			rewriteField(context, "toolResults", entries => rewriteArray(entries, rewriteResult)));
	}

	function rewriteTurn(item: unknown): unknown {
		const turn = payloadObject(item);
		const input = payloadObject(turn?.userInputMessage);
		const assistant = payloadObject(turn?.assistantResponseMessage);
		const next = turn && input && !assistant ? rewriteField(turn, "userInputMessage", () => rewriteInput(input)) : item;

		// Only the immediately following user turn can answer these calls.
		pairs.nextTurn();
		if (!input && Array.isArray(assistant?.toolUses)) for (const use of assistant.toolUses) {
			const call = payloadObject(use);
			pairs.call(call?.toolUseId, call?.name);
		}
		return next;
	}

	const next = rewriteField(body, "history", items => rewriteArray(items, rewriteTurn));
	return rewriteField(next, "currentMessage", rewriteTurn);
}
