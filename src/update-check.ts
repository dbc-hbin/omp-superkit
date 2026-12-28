import { existsSync } from "node:fs";
import { mkdir, open, readFile, readdir, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { version as installedVersion } from "../package.json";
import { repository, updateCheckout } from "./update-checkout";

const root = resolve(import.meta.dir, "..");
const latestRelease = "https://api.github.com/repos/dbc-hbin/omp-superkit/releases/latest";
const stableTag = /^v?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

interface Context {
  readonly cwd: string;
  readonly mode: string;
  readonly agent: { readonly kind: "main" | "sub" };
  readonly ui: {
    notify(message: string, level: "info" | "warning"): void;
    confirm(title: string, message: string, options?: { readonly signal: AbortSignal }): Promise<boolean>;
  };
}
export interface UpdateCheckApi {
  on(event: "session_start" | "session_shutdown", handler: (event: unknown, ctx: Context) => void): void;
  registerCommand(name: string, options: {
    readonly description: string;
    handler(args: string, ctx: Context): Promise<void>;
  }): void;
}

function isStableTag(tag: unknown): tag is string {
  return typeof tag === "string" && tag.length <= 128 && tag.trim() === tag && stableTag.test(tag);
}

type ReleaseRequest = (url: string, options: RequestInit) => Promise<Response>;

async function fetchLatestTag(signal: AbortSignal, request: ReleaseRequest): Promise<string | undefined> {
  const response = await request(latestRelease, {
    signal, credentials: "omit", redirect: "error",
    headers: { Accept: "application/vnd.github+json", "User-Agent": "omp-superkit-update-check" },
  });
  if (!response.ok) return;
  const release: unknown = await response.json();
  if (typeof release === "object" && release !== null && "tag_name" in release && isStableTag(release.tag_name)
    && "draft" in release && release.draft === false && "prerelease" in release && release.prerelease === false) {
    return release.tag_name;
  }
}

// One request per user cache per UTC day, including failed attempts. Concurrent OMP starts
// cannot both claim the day. Store only the stable tag; a cached update can still be shown at startup.
export async function checkForRelease(cacheDir: string, signal: AbortSignal, request: ReleaseRequest = fetch): Promise<string | undefined> {
  const day = new Date().toISOString().slice(0, 10);
  const path = join(cacheDir, day);
  await mkdir(cacheDir, { recursive: true, mode: 0o700 });
  signal.throwIfAborted();
  let slot;
  try {
    slot = await open(path, "wx", 0o600);
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
  }
  let tag: string | undefined;
  if (slot) {
    try {
      for (const entry of await readdir(cacheDir)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(entry) && entry < day) await unlink(join(cacheDir, entry));
      }
      tag = await fetchLatestTag(signal, request);
      if (tag) await slot.writeFile(tag);
    } finally {
      await slot.close();
    }
  } else {
    tag = await readFile(path, "utf8");
  }
  if (!isStableTag(tag)) return;
  const version = tag.replace(/^v/, "");
  if (Bun.semver.order(version, installedVersion) <= 0) return;
  return `omp-superkit update: ${installedVersion} → ${version}\n${repository}/releases/tag/${encodeURIComponent(tag)}`;
}

async function updateMode(cwd: string) {
  const [{ lookup }, { findScopedSettings }] = await Promise.all([
    import("@oh-my-pi/pi-coding-agent/config/registry"),
    import("@oh-my-pi/pi-coding-agent/config/settings"),
  ]);
  const scope = findScopedSettings(cwd);
  if (!scope || lookup("models.offline")?.get(scope) === true) return "offline";
  return lookup("startup.checkUpdate")?.get(scope) === true ? "automatic" : "manual";
}

async function notifyOnStartup(ctx: Context, signal: AbortSignal): Promise<void> {
  if (await updateMode(ctx.cwd) !== "automatic") return;
  const cache = process.env.XDG_CACHE_HOME || (process.platform === "win32" && process.env.LOCALAPPDATA) || join(homedir(), ".cache");
  const notice = await checkForRelease(join(cache, "omp-superkit", "releases"), signal);
  if (notice && !signal.aborted) {
    const hint = existsSync(join(root, ".git")) ? "\nRun /superkit-update to update this checkout." : "";
    ctx.ui.notify(notice + hint, "info");
  }
}

async function update(ctx: Context, signal: AbortSignal): Promise<void> {
  const { ui } = ctx;
  if (!existsSync(join(root, ".git"))) {
    ui.notify(`Not a Git checkout: ${root}\nDownload the release ZIP at ${repository}/releases/latest`, "warning");
    return;
  }
  if (await updateMode(ctx.cwd) === "offline") {
    ui.notify("Superkit cannot check for updates while OMP is offline.", "warning");
    return;
  }
  const tag = await fetchLatestTag(AbortSignal.any([signal, AbortSignal.timeout(10_000)]), fetch);
  signal.throwIfAborted();
  if (!tag) {
    ui.notify(`Could not find a stable Superkit release. Check ${repository}/releases/latest`, "warning");
    return;
  }
  if (Bun.semver.order(tag.replace(/^v/, ""), installedVersion) <= 0) {
    ui.notify(`Superkit ${installedVersion} is up to date.`, "info");
    return;
  }
  const confirmed = await ui.confirm(`Update Superkit ${installedVersion} → ${tag}?`,
    `${root}\nCheck out the release in detached HEAD mode and rebuild frontend references. Restart OMP afterwards.`, { signal });
  if (!confirmed || signal.aborted) return;
  ui.notify(`Updating Superkit to ${tag} and rebuilding frontend references…`, "info");
  await updateCheckout(root, { current: installedVersion, tag }, signal);
  if (!signal.aborted) ui.notify(`Updated Superkit to ${tag}. Restart OMP to use it.`, "info");
}

export function registerUpdateCheck(pi: UpdateCheckApi): void {
  let session: AbortController | undefined;
  let pending: Promise<void> | undefined;
  pi.registerCommand("superkit-update", {
    description: "Update this Superkit Git checkout to the latest stable release",
    handler: async (args, ctx) => {
      if (args.trim()) return ctx.ui.notify("/superkit-update takes no arguments.", "warning");
      const signal = session?.signal;
      if (ctx.mode !== "tui" || ctx.agent.kind !== "main" || !signal || signal.aborted) {
        return ctx.ui.notify("Run /superkit-update in the main interactive OMP session.", "warning");
      }
      if (pending) return ctx.ui.notify("A Superkit update is already in progress.", "warning");
      pending = update(ctx, signal).catch((error: unknown) => {
        if (!(error instanceof Error)) throw error;
        if (!signal.aborted) ctx.ui.notify(`Superkit update failed: ${error.message}`, "warning");
      });
      try {
        await pending;
      } finally {
        pending = undefined;
      }
    },
  });
  pi.on("session_start", (_event, ctx) => {
    if (session || ctx.mode !== "tui" || ctx.agent.kind !== "main") return;
    session = new AbortController();
    const signal = AbortSignal.any([session.signal, AbortSignal.timeout(5_000)]);
    // A best-effort notice must neither delay startup nor warn about offline or unwritable caches.
    void notifyOnStartup(ctx, signal).catch(() => undefined);
  });
  pi.on("session_shutdown", async () => {
    session?.abort();
    session = undefined;
    await pending;
  });
}
