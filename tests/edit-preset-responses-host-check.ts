// Run with: bun tests/edit-preset-responses-host-check.ts (requires installed omp).
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { model, provider } from "./fixtures/edit-preset-responses-provider";
import { loopbackModelCatalog } from "./fixtures/loopback-model-catalog";

interface WireTool { type: string; name?: string }
interface Payload { model: string; tools?: WireTool[] }
const sentinel = "EDIT_PRESET_RESPONSES_COMPLETE";
const requests: Payload[] = [];
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET") return loopbackModelCatalog(pathname, [model]);
    if (request.method !== "POST" || pathname !== "/v1/responses") return new Response(null, { status: 404 });
    requests.push(await request.json() as Payload);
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
  },
});

const root = mkdtempSync(join(tmpdir(), "omp-edit-preset-responses-"));
try {
  const packageRoot = fileURLToPath(new URL("../", import.meta.url));
  const fixture = fileURLToPath(new URL("./fixtures/edit-preset-responses-provider.ts", import.meta.url));
  const scenarios = [];
  // Start with a non-patch format so the positive control also requires Superkit's preset.
  for (const mode of ["replace", "none"]) {
    const home = join(root, mode, "home");
    const agentDir = join(home, "agent");
    const cwd = join(root, mode, "workspace");
    const config = join(root, mode, "config.yml");
    mkdirSync(agentDir, { recursive: true });
    mkdirSync(cwd);
    writeFileSync(config, `edit:\n  mode: ${mode}\ncompaction:\n  enabled: false\nmemory:\n  enabled: false\n`);
    const child = Bun.spawn([
      "omp", "--print", "--mode", "json", "--offline", "--no-extensions",
      "-e", packageRoot, "-e", fixture, "--model", `${provider}/${model}`, "--cwd", cwd, "--config", config,
      "--no-skills", "--no-rules", "--no-title", "--no-session", "--no-lsp", "--no-prewalk",
      "Exercise the native Responses edit tool roster.",
    ], { cwd, stdin: "ignore", stdout: "pipe", stderr: "pipe", timeout: 20_000, killSignal: "SIGKILL", env: {
      PATH: process.env.PATH, LANG: process.env.LANG ?? "en_US.UTF-8", TMPDIR: process.env.TMPDIR ?? tmpdir(),
      HOME: home, PI_CODING_AGENT_DIR: agentDir, OMP_EDIT_PRESET_RESPONSES_BASE: server.url.origin,
    } });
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
} finally {
  await server.stop(true);
  rmSync(root, { recursive: true, force: true });
}
