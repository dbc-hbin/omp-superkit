// Run with: bun tests/super-goal-async-wake-checks.ts
// Each async-wake scenario runs in its own OMP process; the first failure stops the run with its exit code.
import { join } from "node:path";

const scenarios = [
  "baseline", "stopped", "delayed-stop", "stale-dispatch", "late-stop",
  "benign-command", "native-disabled", "existing-todo", "rejected-wait",
];
const check = join(import.meta.dir, "super-goal-host-check.ts");

for (const flag of [...scenarios.map(scenario => `--async-wake-${scenario}`), "--async-wake"]) {
  const child = Bun.spawn([process.execPath, check, flag], { stdin: "inherit", stdout: "inherit", stderr: "inherit" });
  const code = await child.exited;
  if (code !== 0) process.exit(code);
}
