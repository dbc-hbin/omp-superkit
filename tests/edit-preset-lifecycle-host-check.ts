// Run with: bun tests/edit-preset-lifecycle-host-check.ts (requires installed omp).
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { model, provider } from "./fixtures/edit-preset-responses-provider";
import { loopbackModelCatalog } from "./fixtures/loopback-model-catalog";

const result = Promise.withResolvers<{ scenarios?: string[]; error?: string }>();
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET") return loopbackModelCatalog(pathname, [model]);
    if (request.method !== "POST" || pathname !== "/result") return new Response(null, { status: 404 });
    result.resolve(await request.json() as { scenarios?: string[]; error?: string });
    return new Response("ok");
  },
});
const root = mkdtempSync(join(tmpdir(), "omp-edit-preset-lifecycle-"));
const deadline = setTimeout(() => result.reject(new Error("OMP lifecycle probe timed out")), 12_000);
try {
  const home = join(root, "home");
  const agentDir = join(home, "agent");
  const cwd = join(root, "work");
  mkdirSync(agentDir, { recursive: true });
  mkdirSync(cwd);
  const child = Bun.spawn([
    "omp", "--mode", "rpc", "--no-ui", "--offline", "--no-extensions", "--no-session",
    "--no-skills", "--no-rules", "--no-title", "--no-lsp", "--no-prewalk",
    "--model", `${provider}/${model}`,
    "-e", fileURLToPath(new URL("./fixtures/edit-preset-responses-provider.ts", import.meta.url)),
    "-e", fileURLToPath(new URL("./fixtures/edit-preset-lifecycle.ts", import.meta.url)),
  ], { cwd, stdin: "pipe", stdout: "pipe", stderr: "pipe", env: {
    PATH: process.env.PATH, HOME: home, PI_CODING_AGENT_DIR: agentDir,
    TMPDIR: process.env.TMPDIR ?? tmpdir(), LANG: process.env.LANG ?? "en_US.UTF-8",
    OMP_EDIT_PRESET_LIFECYCLE_BASE: server.url.origin,
    OMP_EDIT_PRESET_RESPONSES_BASE: server.url.origin,
  } });
  const logs = Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()]);
  try {
    const receipt = await Promise.race([
      result.promise,
      child.exited.then(async code => { throw new Error(`OMP exited before the lifecycle result (${code}): ${(await logs).join("\n")}`); }),
    ]);
    assert(!receipt.error, receipt.error);
    assert.deepEqual(receipt.scenarios, ["live suspension and resume", "shared SDK settings restored"]);
    console.log(JSON.stringify({ status: "PASS", scenarios: receipt.scenarios }));
  } finally {
    child.kill();
    await child.exited;
    await logs;
  }
} finally {
  clearTimeout(deadline);
  await server.stop(true);
  rmSync(root, { recursive: true, force: true });
}
