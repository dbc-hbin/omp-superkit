import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { adapter } from "./adapt-frontend-refs.mjs";
import { repositoryRoot, thirdPartyMaterializeMap, upstreamNames } from "./frontend-refs-manifest.mjs";
import { lockedSources, readSourceLocks } from "./frontend-source-pins.mjs";

export class FrontendMaterializationError extends Error {
  /** @param {string} code @param {readonly string[]} paths @param {string} message */
  constructor(code, paths, message) {
    super(`[materialize] ${message}`);
    this.name = "FrontendMaterializationError";
    this.code = code;
    this.paths = paths;
  }
}

const initialize = "git submodule update --init --recursive && bun upstream/frontend-source-pins.mjs";

// Exact LF and CRLF outputs of the 0.5.6 adapter (cbfdaea) and its pinned source.
const retiredTasteDigests = new Set([
  "dd508eb6ad6c50959b5fb81a804c25a71864dbb902888b3687f2a6c2295c8545",
  "74f8793edb570b8fd6e55962480d246a5e82b52a2a3339a8ae4662587a694730",
]);

// Gitlinks and the frontend lock file are the source pins; generation never fetches.
/** @param {string} repoRoot */
function validateUpstreams(repoRoot) {
  /** @param {string} cwd @param {readonly string[]} args */
  const git = (cwd, args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const gitlinks = new Map(
    git(repoRoot, ["ls-files", "--stage", "-z", "--", "upstream/skills"])
      .split("\0")
      .flatMap((entry) => {
        const match = /^160000 ([0-9a-f]{40,64}) 0\t(.+)$/.exec(entry);
        return match ? [[match[2], match[1]]] : [];
      }),
  );
  const locks = readSourceLocks(repoRoot);
  const pins = new Map();
  for (const name of upstreamNames) {
    const relative = `upstream/skills/${name}`;
    const root = join(repoRoot, relative);
    const pin = Object.hasOwn(lockedSources, name) ? locks[name] : gitlinks.get(relative);
    if (!pin || !existsSync(join(root, ".git"))) {
      throw new FrontendMaterializationError("uninitialized", [relative], `upstream source not initialized: ${relative}; run: ${initialize}`);
    }
    if (git(root, ["rev-parse", "--revs-only", "HEAD"]) !== pin) {
      throw new FrontendMaterializationError("pin-mismatch", [relative], `upstream checkout differs from recorded pin: ${relative}; preserve local work, then run: ${initialize}`);
    }
    if (git(root, ["status", "--porcelain", "--untracked-files=all"])) {
      throw new FrontendMaterializationError("dirty-source", [relative], `upstream has local changes: ${relative}; preserve them before materializing`);
    }
    pins.set(name, pin);
  }
  return pins;
}

/** @param {string} target @param {{source: string, revision: string}} origin @param {Buffer} bytes */
function materializedContent(target, { source, revision }, bytes) {
  const original = bytes.toString("utf8");
  const adapted = adapter(target, original, revision);
  if (adapted !== original) bytes = Buffer.from(adapted);
  if (target.startsWith("references/designpowers/vendor/skills/") && source.endsWith("/SKILL.md")) {
    const content = bytes.toString("utf8");
    const normalized = content.replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, (frontmatter) =>
      frontmatter.replace(/^description:[ \t]+([^\r\n]*)/m, (line, value) => {
        const description = value.trim();
        return !description || /^["'\[\{|>]/.test(description)
          ? line
          : `description: ${JSON.stringify(description)}`;
      }),
    );
    return normalized === content ? bytes : Buffer.from(normalized);
  }
  if (target.startsWith("references/ui-ux-db/scripts/")) {
    // Prevent writes to the installed skill even when a caller omits Python's -B flag.
    const content = bytes.toString("utf8");
    const normalized = content.replace(/^(?:from|import) (?:core|design_system|preview|reasoning_contract|search)\b/m,
      (line) => `import sys\nsys.dont_write_bytecode = True\n${line}`);
    return normalized === content ? bytes : Buffer.from(normalized);
  }
  return bytes;
}

export function materializeFrontendRefs({ repoRoot = repositoryRoot, targetRoot = join(repoRoot, "skills", "frontend") } = {}) {
  const pins = validateUpstreams(repoRoot);
  const checkedDirectories = new Set();
  // Validate every input and destination before replacing any generated file.
  const outputs = Object.entries(thirdPartyMaterializeMap()).map(([target, { upstream, source }]) => {
    const sourcePath = join(repoRoot, "upstream", "skills", upstream, source);
    if (!existsSync(sourcePath) || !lstatSync(sourcePath).isFile()) {
      throw new FrontendMaterializationError("missing-source", [sourcePath], `missing upstream source: ${upstream}/${source} for ${target}; run: ${initialize}`);
    }
    const parts = target.split("/");
    // Include targetRoot itself so an explicit staging root cannot redirect writes through a symlink.
    for (let index = 0; index <= parts.length; index++) {
      const path = join(targetRoot, ...parts.slice(0, index));
      const isDirectory = index < parts.length;
      if (isDirectory && checkedDirectories.has(path)) continue;
      const stat = lstatSync(path, { throwIfNoEntry: false });
      if (stat && (isDirectory ? !stat.isDirectory() : !stat.isFile())) {
        throw new FrontendMaterializationError("output-path", [path], `generated destination is not a regular file path: ${path}`);
      }
      if (isDirectory) checkedDirectories.add(path);
    }
    const origin = { source, revision: pins.get(upstream) };
    return { target, bytes: materializedContent(target, origin, readFileSync(sourcePath)) };
  });
  for (const { target, bytes } of outputs) {
    const output = join(targetRoot, target);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, bytes);
  }
  // Never follow a link or prune unrecognized local content during an upgrade.
  const design = join(targetRoot, "references", "design");
  const retired = join(design, "gpt-tasteskill.md");
  if (checkedDirectories.has(design) && lstatSync(retired, { throwIfNoEntry: false })?.isFile()) {
    const digest = createHash("sha256").update(readFileSync(retired)).digest("hex");
    if (retiredTasteDigests.has(digest)) unlinkSync(retired);
  }
  return { materialized: outputs.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== "--target-root" || !args[1])) {
    throw new FrontendMaterializationError("arguments", args, "usage: bun upstream/materialize-frontend-refs.mjs [--target-root <frontend-directory>]");
  }
  const result = materializeFrontendRefs(args.length ? { targetRoot: resolve(args[1]) } : {});
  console.log(`[materialize] wrote ${result.materialized} frontend reference files from pinned sources`);
}
