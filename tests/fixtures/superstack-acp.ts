import { strict as assert } from "node:assert";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";

export async function checkSuperstackAcp({
  cwd, packageRoot, providerExtension, config, hostEnv, model, requests,
}: {
  cwd: string;
  packageRoot: string;
  providerExtension: string;
  config: string;
  hostEnv: NodeJS.ProcessEnv;
  model: string;
  requests: readonly unknown[];
}): Promise<void> {
  const offset = requests.length;
  const child = Bun.spawn([
    "omp", "acp", "--offline", "--no-extensions", "-e", packageRoot, "-e", providerExtension,
    "--model", model, "--cwd", cwd, "--config", config, "--tools", "read",
    "--no-prewalk", "--no-rules", "--no-title", "--no-lsp",
  ], { cwd, env: hostEnv, stdin: "pipe", stdout: "pipe", stderr: "pipe" });
  const stderr = new Response(child.stderr).text();
  const lines = createInterface({ input: Readable.from(child.stdout), crlfDelay: Infinity });
  const output = lines[Symbol.asyncIterator]();
  let id = 0;
  let stage = "startup";
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill("SIGKILL");
  }, 30000);

  // One outstanding request at a time; session/update notifications have no id.
  async function call(method: string, params: object): Promise<Record<string, unknown>> {
    stage = `${method} #${++id}`;
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    await child.stdin.flush();
    for (;;) {
      const line = await output.next();
      assert(!line.done, `ACP ${timedOut ? "deadline" : "unexpected EOF"} during ${stage}`);
      const response = JSON.parse(line.value);
      if (response.id === undefined) continue;
      assert.equal(response.id, id, stage);
      assert(!response.error, `${stage}: ${JSON.stringify(response.error)}`);
      return response.result;
    }
  }

  try {
    const initialized = await call("initialize", { protocolVersion: 1, clientCapabilities: {} });
    assert.equal(initialized.protocolVersion, 1);
    const { sessionId } = await call("session/new", { cwd, mcpServers: [] });
    assert(typeof sessionId === "string" && sessionId.length > 0);
    const prompt = (text: string) => call("session/prompt", { sessionId, prompt: [{ type: "text", text }] });

    const blocked = "ACP-BLOCKED-ARGUMENT";
    const { stopReason } = await prompt(`/skill:arena ${blocked}`);
    // ACP maps an aborted assistant to cancelled, but a turn ended before any assistant to end_turn.
    assert(stopReason === "cancelled" || stopReason === "end_turn", `Unexpected ACP stop: ${stopReason}`);
    assert.equal(requests.length, offset, "disabled ACP skill must not reach the provider");

    const ordinary = "ACP-ORDINARY-TURN";
    assert.equal((await prompt(ordinary)).stopReason, "end_turn");
    assert.equal(requests.length, offset + 1);
    const next = JSON.stringify(requests[offset]);
    assert(next.includes(ordinary), "ordinary ACP prompt must reach the provider after abort");
    assert(!next.includes(blocked) && !next.includes("# Arena"), "disabled skill leaked into ACP history");

    assert.equal((await prompt("/superstack")).stopReason, "end_turn");
    assert.equal(requests.length, offset + 1, "ACP toggle must stay local");
    const enabled = "ACP-ENABLED-ARGUMENT";
    assert.equal((await prompt(`/skill:arena ${enabled}`)).stopReason, "end_turn");
    assert.equal(requests.length, offset + 2);
    const last = JSON.stringify(requests[offset + 1]);
    assert(last.includes(enabled) && last.includes("# Arena"), "enabled ACP skill must expand with its arguments");
    assert(!last.includes(blocked), "enabling Superstack must not replay the blocked ACP prompt");

    stage = "shutdown";
    await child.stdin.end();
    assert.equal(await child.exited, 0, timedOut ? "ACP shutdown deadline" : "ACP shutdown failed");
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null && !child.signalCode) child.kill("SIGKILL");
    await child.exited;
    lines.close();
    const errors = await stderr;
    if (child.exitCode !== 0 && errors) console.error(errors);
  }
}
