import { mkdir, readFile, realpath, rmdir } from "node:fs/promises";
import { join } from "node:path";

export const repository = "https://github.com/dbc-hbin/omp-superkit";

class UpdateError extends Error {
  readonly name = "UpdateError";
}

async function versionAt(root: string): Promise<string> {
  const manifest: unknown = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  if (!manifest || typeof manifest !== "object" || !("name" in manifest) || manifest.name !== "omp-superkit" ||
      !("version" in manifest) || typeof manifest.version !== "string") {
    throw new UpdateError(`Invalid Superkit package at ${root}`);
  }
  return manifest.version;
}

function checkoutCommands(root: string, env: NodeJS.ProcessEnv, signal?: AbortSignal) {
  const bun = Bun.which("bun");
  if (!bun) throw new UpdateError("Install Bun and restart OMP before updating Superkit.");
  const run = async (command: string, ...args: string[]) => {
    signal?.throwIfAborted();
    const group = process.platform !== "win32";
    const timeout = AbortSignal.timeout(180_000);
    const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const child = Bun.spawn([command, ...args], {
      cwd: root, env,
      signal: stop, detached: group, stdin: "ignore", stdout: "pipe", stderr: "pipe",
    });
    // Git and Bun can start helpers which inherit the pipes and keep writing after their parent exits.
    const stopHelpers = () => {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === "ESRCH")) throw error;
      }
    };
    if (group) stop.addEventListener("abort", stopHelpers, { once: true });
    try {
      const [code, stdout, stderr] = await Promise.all([
        child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
      ]);
      stop.throwIfAborted();
      if (code !== 0) throw new UpdateError(`${command} ${args[0]} failed (${code}): ${stderr.trim() || stdout.trim()}`);
      return stdout.trim();
    } finally {
      stop.removeEventListener("abort", stopHelpers);
    }
  };
  const git = (...args: string[]) => run("git", ...args);
  const switchTo = (...args: string[]) => git("switch", "--no-overwrite-ignore", "--no-recurse-submodules", ...args);
  const rebuild = async () => {
    await git("submodule", "update", "--init", "--recursive", "--checkout");
    await run(bun, "upstream/frontend-source-pins.mjs");
    await run(bun, "run", "build");
  };
  return { git, switchTo, rebuild };
}

async function restoreCheckout(commands: ReturnType<typeof checkoutCommands>, previous: string, branch: string) {
  const { git, switchTo, rebuild } = commands;
  const tip = branch && await git("branch", "--list", "--format=%(objectname)", "--", branch);
  const reattach = tip === previous ? branch : "";
  let switchError: Error | undefined;
  try {
    if (reattach) await switchTo("--no-guess", reattach);
    else await switchTo("--detach", previous);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    switchError = error;
  }
  if (await git("rev-parse", "HEAD") !== previous || await git("branch", "--show-current") !== reattach) {
    throw switchError ?? new UpdateError("The checkout changed during recovery.");
  }
  await rebuild();
  const location = reattach || `${previous} (detached HEAD)`;
  const moved = branch && !reattach ? ` Left changed branch ${branch} untouched.` : "";
  const warning = switchError ? ` Git also reported: ${switchError.message}` : "";
  return `Restored ${location}.${moved}${warning}`;
}

export async function updateCheckout(root: string, release: {
  readonly current: string;
  readonly tag: string;
}, signal: AbortSignal): Promise<void> {
  const { current, tag } = release;
  // Ask Git without inherited overrides. Preserve transport settings, not the caller's repo or index.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const { git, switchTo, rebuild } = checkoutCommands(root, env, signal);
  const local = new Set((await git("rev-parse", "--local-env-vars")).split(/\r?\n/));
  for (const [key, value] of Object.entries(process.env)) {
    if (/^GIT_/i.test(key) && !local.has(key.toUpperCase())) env[key] = value;
  }
  env.GIT_TERMINAL_PROMPT = "0";
  if (await realpath(await git("rev-parse", "--show-toplevel")) !== await realpath(root)) {
    throw new UpdateError(`Not the root of a Git checkout: ${root}`);
  }
  const lock = join(await git("rev-parse", "--absolute-git-dir"), "superkit-update.lock");
  try {
    await mkdir(lock);
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    throw new UpdateError(`Another Superkit update holds ${lock}. Check for a running update before removing a stale lock.`);
  }
  try {
    const clean = async () => {
      const changes = await git("status", "--porcelain", "--untracked-files=no", "--ignore-submodules=untracked");
      if (changes) throw new UpdateError(`Commit or stash tracked changes in ${root} first:\n${changes}`);
    };
    await clean();
    if (await versionAt(root) !== current) throw new UpdateError("Superkit changed on disk. Restart OMP before updating.");
    const previous = await git("rev-parse", "HEAD");
    const branch = await git("branch", "--show-current");
    const ref = `refs/tags/${tag}`;
    await git("fetch", "--quiet", "--no-tags", "--no-recurse-submodules", repository, `${ref}:${ref}`);
    const target = await git("rev-parse", "--verify", `${ref}^{commit}`);
    await clean();
    if (await git("rev-parse", "HEAD") !== previous || await git("branch", "--show-current") !== branch) {
      throw new UpdateError("The checkout changed during the download. No update applied.");
    }
    try {
      await switchTo("--detach", target);
      if (await versionAt(root) !== tag.replace(/^v/, "")) throw new UpdateError(`Package version does not match ${tag}.`);
      await rebuild();
      if (await git("rev-parse", "HEAD") !== target) throw new UpdateError("Superkit HEAD changed during the build.");
      signal.throwIfAborted();
    } catch (cause) {
      const failure = cause instanceof Error ? cause : new UpdateError(String(cause), { cause });
      const restore = checkoutCommands(root, env);
      // A post-checkout hook can fail after Git has changed HEAD, in either direction.
      const head = await restore.git("rev-parse", "HEAD");
      const attached = await restore.git("branch", "--show-current");
      if (head === previous && attached === branch) throw failure;
      if (head !== target || attached) {
        throw new UpdateError(`Checkout moved; refusing to switch it back to ${previous}. ${failure.message}`);
      }
      let restored: string;
      try {
        restored = await restoreCheckout(restore, previous, branch);
      } catch (recovery) {
        if (!(recovery instanceof Error)) throw recovery;
        throw new UpdateError(`Recovery failed in ${root} (previous commit ${previous}): ${recovery.message}\n${failure.message}`);
      }
      throw new UpdateError(`${restored} ${failure.message}`, { cause: failure });
    }
  } finally {
    await rmdir(lock);
  }
}
