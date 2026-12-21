import { createInterface } from "node:readline";

// One OMP JSON stream per trial. Never persist prompts, reasoning or tool payloads.
const tools = [];
const pending = new Map();
const turns = [];
let errors = 0;
let answer = "";

for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line.trim()) continue;
  const event = JSON.parse(line);
  if (typeof event?.type !== "string") throw new TypeError("Expected an OMP JSON event");
  const id = event.toolCallId;
  if (event.type === "tool_execution_start") {
    if (!id || pending.has(id)) throw new TypeError("Missing or duplicate tool call ID");
    const call = { name: event.toolName, status: "unfinished" };
    if (event.toolName === "read") call.path = event.args?.path;
    tools.push(call);
    pending.set(id, call);
  } else if (event.type === "tool_execution_end") {
    const call = pending.get(id);
    if (!call || typeof event.isError !== "boolean") throw new TypeError("Unmatched tool result");
    call.status = event.isError ? "failed" : "ok";
    pending.delete(id);
  } else if (event.type === "error") {
    errors++;
  } else if (event.type === "message_end" && event.message?.role === "assistant") {
    const { model, stopReason, usage, content, errorMessage } = event.message;
    if (errorMessage) errors++;
    const turn = { model, stopReason };
    if (usage) {
      const { input, output, cacheRead, cacheWrite, totalTokens } = usage;
      turn.usage = { input, output, cacheRead, cacheWrite, totalTokens };
    }
    turns.push(turn);
    answer = stopReason === "stop"
      ? content.filter(part => part.type === "text").map(part => part.text).join("").trim()
      : "";
  }
}

console.log(JSON.stringify({ tools, turns, errors, answer }));
if (!answer || pending.size) process.exitCode = 1;
