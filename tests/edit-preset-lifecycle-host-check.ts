// Run with: bun tests/edit-preset-lifecycle-host-check.ts (requires installed omp).
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { hostArgs, isolatedHost, providerFixture, withEditPresetLoopback } from "./fixtures/edit-preset-loopback";

type Receipt = { scenarios?: string[]; error?: string };
const result = Promise.withResolvers<Receipt>();
await withEditPresetLoopback("lifecycle", "/result", (receipt: Receipt) => {
  result.resolve(receipt);
  return new Response("ok");
}, async (root, origin) => {
  const deadline = setTimeout(() => result.reject(new Error("OMP lifecycle probe timed out")), 12_000);
  try {
    const host = isolatedHost(join(root, "work"), origin);
    const child = Bun.spawn([
      "omp", "--mode", "rpc", "--no-ui", ...hostArgs, "-e", providerFixture, "-e", join(import.meta.dir, "fixtures/edit-preset-lifecycle.ts"),
    ], { ...host, stdin: "pipe", env: { ...host.env, OMP_EDIT_PRESET_LIFECYCLE_BASE: origin } });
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
  }
});
