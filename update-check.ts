import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

interface UpdateCheckContext {
  mode?: string;
  agent: { kind: "main" | "sub" };
  ui: { notify(message: string, level: "warning" | "info"): void };
}
export interface UpdateCheckApi {
  on(event: "session_start", handler: (event: unknown, ctx: UpdateCheckContext) => void): void;
}
export type GitRunner = (args: string[]) => Promise<string>;

const root = dirname(fileURLToPath(import.meta.url));
const git: GitRunner = args => {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  execFile("git", ["-C", root, ...args], { timeout: 20_000, windowsHide: true }, (error, stdout, stderr) => {
    if (error) reject(new Error(stderr.trim() || error.message));
    else resolve(stdout.trim());
  });
  return promise;
};

/** Fetches the tracked upstream and returns a notice when local HEAD is behind it. */
export async function checkForUpdates(run: GitRunner = git): Promise<string | undefined> {
  await run(["fetch", "--quiet"]);
  const behind = Number(await run(["rev-list", "--count", "HEAD..@{upstream}"]));
  if (!behind) return;
  const latest = await run(["log", "-1", "--format=%s", "@{upstream}"]);
  return `omp-superkit: ${behind} update(s) available (latest: ${latest}). Update with\n`
    + `  git -C "${root}" pull && git -C "${root}" submodule update --init --recursive && bun "${join(root, "upstream", "materialize-frontend-refs.mjs")}"\n`
    + "then restart OMP.";
}

export function registerUpdateCheck(pi: UpdateCheckApi, run: GitRunner = git): void {
  let checked = false;
  pi.on("session_start", (_event, ctx) => {
    // Once per OMP process, interactive main session only; never delay startup.
    if (checked || ctx.agent.kind !== "main" || ctx.mode !== "tui") return;
    checked = true;
    checkForUpdates(run).then(
      notice => { if (notice) ctx.ui.notify(notice, "info"); },
      (error: Error) => ctx.ui.notify(`omp-superkit: update check failed: ${error.message}`, "warning"),
    );
  });
}
