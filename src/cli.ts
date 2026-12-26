#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fetchLatestTag, repository } from "./update-check";

// Moves a Git checkout to a release and rebuilds its generated references.
// A failed rebuild returns to the previous branch or commit. Returns false when already current.
export function updateCheckout(root: string, tag: string, source = repository): boolean {
  // Without this check, Git would act on a repository that merely contains an extracted ZIP.
  if (!existsSync(join(root, ".git"))) {
    throw new Error(`${root} is not a Git checkout. Download the release ZIP from ${repository}/releases/latest`);
  }
  const { version }: { version: string } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  if (Bun.semver.order(tag.replace(/^v/, ""), version) <= 0) return false;

  const read = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: root, stdio: "inherit" });
  // Untracked files such as bun.lock may stay; Git refuses a checkout that would overwrite one.
  const changes = read("status", "--porcelain", "--untracked-files=no");
  if (changes) throw new Error(`Commit or remove the local changes in ${root} first:\n${changes}`);

  const switchTo = (ref: string) => {
    run("git", "-c", "advice.detachedHead=false", "checkout", "--quiet", ref, "--");
    run("git", "submodule", "--quiet", "update", "--init", "--recursive");
    run(process.execPath, "upstream/frontend-source-pins.mjs");
    run(process.execPath, "run", "--silent", "build");
  };
  const previous = read("branch", "--show-current") || read("rev-parse", "HEAD");
  run("git", "fetch", "--quiet", "--no-tags", "--no-recurse-submodules", source, `refs/tags/${tag}:refs/tags/${tag}`);
  try {
    switchTo(tag);
  } catch (error) {
    console.error(`Update to ${tag} failed; restoring ${previous}`);
    switchTo(previous);
    throw error;
  }
  return true;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] !== "update") {
    console.error("usage: superkit update");
    process.exit(1);
  }
  // Ctrl+C also stops the running child; staying alive lets its failure trigger the restore.
  process.on("SIGINT", () => {});
  try {
    const tag = await fetchLatestTag(AbortSignal.timeout(10_000), fetch);
    if (!tag) throw new Error("GitHub did not return a stable Superkit release");
    const updated = updateCheckout(resolve(import.meta.dir, ".."), tag);
    console.log(updated ? `Updated Superkit to ${tag}. Restart OMP to use it.` : "Superkit is already up to date.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
