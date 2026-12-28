import { delimiter, dirname } from "node:path";
import { withLatestStockOmp } from "./fixtures/latest-stock-omp";

const checks: readonly (readonly string[])[] = [
  ["tests/super-host-check.ts"],
  ["tests/super-goal-host-check.ts"],
  ["tests/super-goal-host-check.ts", "--plan-only"],
  ["run", "test:host:async-wake"],
  ["tests/child-preset-host-check.ts"],
  ["tests/prewalk-host-check.ts"],
  ["tests/code-mode-host-check.ts"],
  ["tests/code-mode-host-check.ts", "--js-only"],
  ["tests/code-mode-host-check.ts", "--py-only"],
  ["tests/code-mode-host-check.ts", "--edit-disabled"],
  ["tests/edit-preset-lifecycle-host-check.ts"],
  ["tests/edit-preset-responses-host-check.ts"],
  ["tests/code-mode-task-host-check.ts"],
];
const args = process.argv.slice(2);
// The Superstack suite takes about as long as the other scenarios combined.
// Keep focused invocations and local runs serial unless explicitly requested.
const groups = args.length === 1 && args[0] === "--parallel"
  ? [checks.slice(0, 1), checks.slice(1)]
  : [args.length ? [args] : checks];

await withLatestStockOmp(async binary => {
  const env = {
    ...process.env,
    PATH: [dirname(binary), process.env.PATH].filter(Boolean).join(delimiter),
    SUPERKIT_SUPER_GOAL_OMP: binary,
  };
  const results = await Promise.allSettled(groups.map(async group => {
    for (const check of group) {
      console.log(`Checking ${check.join(" ")}`);
      const child = Bun.spawn([process.execPath, ...check], { env, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
      const code = await child.exited;
      if (code !== 0) {
        process.exitCode = code;
        console.error(`Failed: ${check.join(" ")} (exit ${code})`);
      }
    }
  }));
  // Keep the verified binary alive until both groups finish, even on a spawn error.
  const errors = results.flatMap(result => result.status === "rejected" ? [result.reason] : []);
  if (errors.length) throw new AggregateError(errors, "Host checks could not run");
});
