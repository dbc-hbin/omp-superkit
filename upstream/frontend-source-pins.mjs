import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { repositoryRoot } from "./frontend-refs-manifest.mjs";

export const lockPath = "upstream/frontend-refs.lock.json";
export const lockedSources = Object.freeze({
  "taste-skill-classics": "https://github.com/Leonxlnx/taste-skill-classics.git",
  "imagegen-skills": "https://github.com/Leonxlnx/imagegen-skills.git",
});

export function readSourceLocks(repoRoot) {
  const pins = JSON.parse(readFileSync(join(repoRoot, lockPath), "utf8"));
  for (const name of Object.keys(lockedSources)) {
    if (typeof pins?.[name] !== "string" || !/^[0-9a-f]{40}$/.test(pins[name])) {
      throw new Error(`Invalid commit for ${name} in ${lockPath}`);
    }
  }
  return pins;
}

function prepareSources(refresh) {
  const pins = readSourceLocks(repositoryRoot);
  for (const [name, url] of Object.entries(lockedSources)) {
    const root = join(repositoryRoot, "upstream", "skills", name);
    const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
    mkdirSync(root, { recursive: true });
    if (!lstatSync(root).isDirectory()) throw new Error(`Expected a real directory at ${root}`);
    if (!existsSync(join(root, ".git"))) {
      if (readdirSync(root).length) throw new Error(`Expected an empty directory at ${root}`);
      git("init", "--quiet");
    }
    if (git("status", "--porcelain", "--untracked-files=all")) {
      throw new Error(`Preserve local changes in ${root} before preparing frontend sources`);
    }
    const current = git("rev-parse", "--revs-only", "HEAD");
    if (!refresh && current === pins[name]) continue;
    git("fetch", "--no-tags", "--depth=1", url, refresh ? "HEAD" : pins[name]);
    const fetched = git("rev-parse", "FETCH_HEAD");
    if (!refresh && fetched !== pins[name]) throw new Error(`${name} did not return the pinned commit`);
    if (current !== fetched) git("switch", "--detach", fetched);
    pins[name] = fetched;
  }
  if (refresh) {
    const path = join(repositoryRoot, lockPath);
    const contents = `${JSON.stringify(pins, null, 2)}\n`;
    if (readFileSync(path, "utf8") !== contents) {
      const temp = `${path}.${process.pid}.tmp`;
      writeFileSync(temp, contents, { flag: "wx" });
      renameSync(temp, path);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--refresh")) {
    throw new Error("usage: bun upstream/frontend-source-pins.mjs [--refresh]");
  }
  prepareSources(args.length === 1);
}
