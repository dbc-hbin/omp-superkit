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

await withLatestStockOmp(async binary => {
  const env = {
    ...process.env,
    PATH: [dirname(binary), process.env.PATH].filter(Boolean).join(delimiter),
    SUPERKIT_SUPER_GOAL_OMP: binary,
  };
  for (const check of args.length ? [args] : checks) {
    console.log(`Checking ${check.join(" ")}`);
    const child = Bun.spawn([process.execPath, ...check], { env, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
    const code = await child.exited;
    if (code !== 0) {
      process.exitCode = code;
      console.error(`Failed: ${check.join(" ")} (exit ${code})`);
    }
  }
});
