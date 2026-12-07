// Run with: bun tests/edit-preset-responses-host-check.ts (requires installed omp).
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { hostArgs, isolatedHost, providerFixture, withEditPresetLoopback } from "./fixtures/edit-preset-loopback";
import { model } from "./fixtures/edit-preset-responses-provider";

interface WireTool { type: string; name?: string }
interface Payload { model: string; tools?: WireTool[] }
const sentinel = "EDIT_PRESET_RESPONSES_COMPLETE";
const requests: Payload[] = [];
await withEditPresetLoopback("responses", "/v1/responses", (payload: Payload) => {
  requests.push(payload);
  const item = {
    id: "msg_probe", type: "message", role: "assistant", status: "completed",
    content: [{ type: "output_text", text: sentinel, annotations: [] }],
  };
  const events = [
    { type: "response.output_item.done", output_index: 0, item },
    { type: "response.completed", response: { id: "resp_probe", status: "completed", output: [item] } },
  ];
  return new Response(events.map((event, sequence_number) =>
    `event: ${event.type}\ndata: ${JSON.stringify({ ...event, sequence_number })}\n\n`).join(""),
  { headers: { "content-type": "text/event-stream" } });
}, async (root, origin) => {
  const packageRoot = join(import.meta.dir, "../");
  const scenarios = [];
  // Start with a non-patch format so the positive control also requires Superkit's preset.
  for (const mode of ["replace", "none"]) {
    const host = isolatedHost(join(root, mode, "workspace"), origin);
    const config = join(root, mode, "config.yml");
    writeFileSync(config, `edit:\n  mode: ${mode}\ncompaction:\n  enabled: false\nmemory:\n  enabled: false\n`);
    const child = Bun.spawn([
      "omp", "--print", "--mode", "json", ...hostArgs, "-e", packageRoot, "-e", providerFixture, "--cwd", host.cwd, "--config", config,
      "Exercise the native Responses edit tool roster.",
    ], { ...host, stdin: "ignore", timeout: 20_000, killSignal: "SIGKILL" });
    const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
    assert.equal(code, 0, `edit.mode=${mode}: ${child.signalCode ?? ""} ${stderr}`);
    const events = stdout.split("\n").filter(line => line.startsWith("{")).map(line => JSON.parse(line));
    const error = events.find(event => event.type === "extension_error" ||
      event.type === "message_end" && event.message?.stopReason === "error");
    assert(!error, `edit.mode=${mode}: ${JSON.stringify(error)}`);
    assert(events.some(event => event.type === "message_end" && event.message?.role === "assistant" &&
      event.message.content.some((block: { type: string; text?: string }) => block.type === "text" && block.text === sentinel)),
    `edit.mode=${mode}: OMP must consume the loopback Responses stream`);

    assert.equal(requests.length, 1, `edit.mode=${mode}: expected exactly one Responses request`);
    const body = requests.pop()!;
    assert.equal(body.model, model);
    assert(body.tools?.some(tool => tool.type === "function" && tool.name === "read"), `edit.mode=${mode}: native read must remain exposed`);
    const editTools = body.tools.filter(tool => tool.name === "edit" || tool.name === "apply_patch")
      .map(({ type, name }) => ({ type, name }));
    assert.deepEqual(editTools, mode === "none" ? [] : [{ type: "custom", name: "apply_patch" }],
      `edit.mode=${mode}: unexpected native Responses edit tools`);
    scenarios.push({ mode, editTools });
  }
  console.log(JSON.stringify({ status: "PASS", transport: "openai-responses", model, scenarios }));
});
