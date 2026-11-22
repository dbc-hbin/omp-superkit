import { expect, test } from "bun:test";
import { checkForUpdates, registerUpdateCheck } from "./update-check";
import type { GitRunner } from "./update-check";

const runner = (behind: string, calls: string[][] = []): GitRunner => async args => {
  calls.push(args);
  if (args[0] === "rev-list") return behind;
  if (args[0] === "log") return "feat: newer prompts";
  return "";
};

test("reports pending upstream commits after fetching", async () => {
  const calls: string[][] = [];
  const notice = await checkForUpdates(runner("3", calls));
  expect(calls[0]).toEqual(["fetch", "--quiet"]);
  expect(notice).toContain("3 update(s) available (latest: feat: newer prompts)");
});

test("stays silent when up to date", async () => {
  expect(await checkForUpdates(runner("0"))).toBeUndefined();
});

test("checks once per process, only for the interactive main session", async () => {
  const handlers: Array<(event: unknown, ctx: never) => void> = [];
  const calls: string[][] = [];
  const notices: Array<[string, string]> = [];
  const { promise: notified, resolve } = Promise.withResolvers<void>();
  registerUpdateCheck({ on: (_event, handler) => { handlers.push(handler as never); } }, runner("1", calls));
  const ctx = (kind: "main" | "sub", mode: string) => ({
    mode, agent: { kind }, ui: { notify: (message: string, level: string) => { notices.push([message, level]); resolve(); } },
  }) as never;
  handlers[0](undefined, ctx("sub", "tui"));
  handlers[0](undefined, ctx("main", "rpc"));
  expect(calls).toEqual([]);
  handlers[0](undefined, ctx("main", "tui"));
  handlers[0](undefined, ctx("main", "tui"));
  await notified;
  expect(calls.filter(args => args[0] === "fetch")).toHaveLength(1);
  expect(notices).toHaveLength(1);
  expect(notices[0][1]).toBe("info");
});

test("reports a failed check as a warning", async () => {
  const handlers: Array<(event: unknown, ctx: never) => void> = [];
  const { promise, resolve } = Promise.withResolvers<[string, string]>();
  registerUpdateCheck({ on: (_event, handler) => { handlers.push(handler as never); } }, async () => { throw new Error("offline"); });
  handlers[0](undefined, { mode: "tui", agent: { kind: "main" }, ui: { notify: (m: string, l: string) => resolve([m, l]) } } as never);
  expect(await promise).toEqual(["omp-superkit: update check failed: offline", "warning"]);
});
