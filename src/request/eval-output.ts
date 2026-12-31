import { rewriteBlockEval } from "./eval-blocks";
import { rewriteKiroEval } from "./eval-kiro";
import { createSpanProjector } from "./eval-spans";
import { anthropicOAuth, payloadObject, requestLayout, rewriteArray, rewriteField } from "./request-tools";

type Message = Record<string, unknown>;
export type EvalResult = { readonly id: string; readonly text?: string };
export type EvalPairs = {
  nextTurn(): void;
  call(id: unknown, name: unknown): void;
  result(id: unknown, text: string): string;
};

// Calls, not their sometimes absent or reordered results, own the delivery slots.
export function createEvalCapture(originals: EvalResult[]) {
  const pending = new Map<string, number>();
  return (message: Message): Message => {
    if (message.role === "assistant" && Array.isArray(message.content)) {
      pending.clear();
      for (const value of message.content) {
        const call = payloadObject(value);
        if (call?.type !== "toolCall" || call.name !== "eval" || typeof call.id !== "string") continue;
        pending.set(call.id, originals.length);
        originals.push({ id: call.id });
      }
    }
    if (message.role !== "toolResult" || message.toolName !== "eval" || message.collapsedAt !== undefined) return message;
    // Quote literal markers before providers rename IDs or flatten text and media.
    const next = rewriteField(message, "content", blocks => rewriteArray(blocks, value => {
      const block = payloadObject(value);
      if (block?.type !== "text" || typeof block.text !== "string") return value;
      const text = block.text.replace(/^(\\*)(?=\[Same as Eval (?:call |result #))/gm, "\\$1");
      return text === block.text ? value : { ...block, text };
    }));
    const id = message.toolCallId;
    if (typeof id !== "string") return next;
    const slot = pending.get(id);
    if (slot === undefined) return next;
    pending.delete(id);
    const blocks = next.content;
    const block = Array.isArray(blocks) && blocks.length === 1 ? payloadObject(blocks[0]) : undefined;
    if (message.isError === false && block?.type === "text" && typeof block.text === "string") {
      originals[slot] = { id, text: block.text };
    }
    return next;
  };
}

// Bind calls in order, never by looking up a future result. An unmatched call stays verbatim.
function projector(originals: readonly EvalResult[], evalName: string, responses: boolean): EvalPairs {
  const compact = createSpanProjector();
  const pending = new Map<string, string>();
  const seen = new Set<string>();
  const calls = originals.values();
  return {
    nextTurn() { pending.clear(); },
    call(id, name) {
      if (typeof id !== "string" || name !== evalName) return;
      const original = calls.next().value;
      if (!original) return;
      // Only Responses combines the call and item IDs. Chat IDs are opaque.
      const expected = responses ? original.id.split("|", 1)[0] : original.id;
      if (id === expected && !seen.has(id) && original.text !== undefined && /^[\w.:-]{1,128}$/.test(id)) {
        pending.set(id, original.text);
      } else pending.delete(id);
      seen.add(id);
    },
    result(id, text) {
      if (typeof id !== "string") return text;
      const original = pending.get(id);
      pending.delete(id);
      return original === text ? compact(id, text) : text;
    },
  };
}

function rewriteOpenAI(body: Message, responses: boolean, pairs: EvalPairs) {
  return rewriteField(body, responses ? "input" : "messages", items => rewriteArray(items, item => {
    const message = payloadObject(item);
    if (!message) return item;
    if (responses) {
      if (message.type === "function_call") pairs.call(message.call_id, message.name);
      if (message.type !== "function_call_output") return item;
    } else {
      if (message.role === "assistant" && Array.isArray(message.tool_calls)) {
        for (const value of message.tool_calls) {
          const call = payloadObject(value);
          pairs.call(call?.id, payloadObject(call?.function)?.name);
        }
      }
      if (message.role !== "tool") return item;
    }
    const id = responses ? message.call_id : message.tool_call_id;
    return rewriteField(message, responses ? "output" : "content", value => {
      if (typeof value === "string") return pairs.result(id, value);
      if (!Array.isArray(value) || value.length !== 1) return value;
      const part = payloadObject(value[0]);
      if (part?.type !== (responses ? "input_text" : "text") || typeof part.text !== "string") return value;
      const text = pairs.result(id, part.text);
      return part.text === text ? value : [{ ...part, text }];
    });
  }));
}

export function projectEvalPayload(payload: unknown, api: string, originals: readonly EvalResult[]) {
  if (!originals.length) return payload;
  const root = payloadObject(payload);
  const layout = root && requestLayout(root, api);
  if (!root || !layout) return payload;
  const { kind, body, path } = layout;
  const name = kind === "anthropic" && anthropicOAuth(body) ? "_eval" : "eval";
  const pairs = projector(originals, name, kind === "responses");
  // Google SDK keeps tools in config, but conversation contents beside it.
  if (kind === "google" && path === "config") return rewriteBlockEval(root, kind, pairs);
  let next: Message;
  switch (kind) {
    case "chat": case "responses": next = rewriteOpenAI(body, kind === "responses", pairs); break;
    case "kiro": next = rewriteKiroEval(body, pairs); break;
    case "anthropic": case "bedrock": case "google": next = rewriteBlockEval(body, kind, pairs); break;
    case "cursor": case "gitlab": case "devin": return payload;
  }
  return path ? rewriteField(root, path, () => next) : next;
}
