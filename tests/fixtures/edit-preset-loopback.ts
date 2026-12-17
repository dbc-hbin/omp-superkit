import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { model, provider } from "./edit-preset-responses-provider";
import { removeHostRoot } from "./remove-host-root";
import { loopbackModelCatalog } from "./loopback-model-catalog";

export const hostArgs = [
  "--offline", "--no-extensions", "--no-session", "--no-skills", "--no-rules", "--no-title", "--no-lsp", "--no-prewalk",
  "--model", `${provider}/${model}`,
];
export const providerFixture = join(import.meta.dir, "edit-preset-responses-provider.ts");

export function isolatedHost(cwd: string, origin: string) {
  const home = join(dirname(cwd), "home");
  const agentDir = join(home, "agent");
  mkdirSync(agentDir, { recursive: true });
  mkdirSync(cwd);
  return { cwd, stdout: "pipe", stderr: "pipe", env: {
    PATH: process.env.PATH, HOME: home, USERPROFILE: home, PI_CODING_AGENT_DIR: agentDir,
    TMPDIR: process.env.TMPDIR ?? tmpdir(), LANG: process.env.LANG ?? "en_US.UTF-8",
    OMP_EDIT_PRESET_RESPONSES_BASE: origin,
  } } as const;
}

export async function withEditPresetLoopback<T>(
  name: string, path: string, post: (body: T) => Response, run: (root: string, origin: string) => Promise<void>,
) {
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (request.method === "GET") return loopbackModelCatalog(pathname, [model]);
      if (request.method === "POST" && pathname === path) return post(await request.json() as T);
      return new Response(null, { status: 404 });
    },
  });
  const root = mkdtempSync(join(tmpdir(), `omp-edit-preset-${name}-`));
  try {
    await run(root, server.url.origin);
  } finally {
    await server.stop(true);
    await removeHostRoot(root);
  }
}
