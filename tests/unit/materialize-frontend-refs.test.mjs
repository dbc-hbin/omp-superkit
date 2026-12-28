import { afterAll, afterEach, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { designOriginals, repositoryRoot, thirdPartyMaterializeMap, upstreamNames } from "../../upstream/frontend-refs-manifest.mjs";
import { FrontendMaterializationError, materializeFrontendRefs } from "../../upstream/materialize-frontend-refs.mjs";
import { lockPath, lockedSources, readSourceLocks } from "../../upstream/frontend-source-pins.mjs";

// Git process startup on Windows can exceed Bun's 5s default.
setDefaultTimeout(30_000);

const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function git(root, ...args) {
  return execFileSync("git", ["-C", root, "-c", "user.name=Materializer Test", "-c", "user.email=materializer@example.invalid", ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function put(root, path, content) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function pinSource(root, name, pins) {
  const module = join(root, "upstream", "skills", name);
  git(module, "add", ".");
  git(module, "commit", "--quiet", "-m", "Fixture source");
  const head = git(module, "rev-parse", "HEAD");
  if (Object.hasOwn(lockedSources, name)) pins[name] = head;
  else git(root, "update-index", "--add", "--cacheinfo", `160000,${head},upstream/skills/${name}`);
}

// Build real Git repositories once. Each case gets private files, indexes and refs.
const template = mkdtempSync(join(tmpdir(), "frontend-template-"));
afterAll(() => rmSync(template, { recursive: true, force: true }));
beforeAll(() => {
  git(template, "init", "--quiet");
  for (const name of upstreamNames) {
    const module = join(template, "upstream", "skills", name);
    mkdirSync(module, { recursive: true });
    git(module, "init", "--quiet");
  }
  for (const { upstream, source } of Object.values(thirdPartyMaterializeMap())) {
    const key = `${upstream}/${source}`;
    put(template, `upstream/skills/${key}`, Buffer.from(`${key}\r\n\0\xff`, "latin1"));
  }
  const pins = {};
  for (const name of upstreamNames) pinSource(template, name, pins);
  put(template, lockPath, JSON.stringify(pins));
});

function fixture({ omit, contents = new Map() } = {}) {
  const root = mkdtempSync(join(tmpdir(), "frontend-materializer-"));
  roots.push(root);
  cpSync(template, root, { recursive: true });
  const changed = new Set();
  for (const [key, content] of contents) {
    put(root, `upstream/skills/${key}`, content);
    changed.add(key.split("/")[0]);
  }
  if (omit) {
    rmSync(join(root, "upstream", "skills", omit));
    changed.add(omit.split("/")[0]);
  }
  if (changed.size) {
    const pins = readSourceLocks(root);
    for (const name of changed) pinSource(root, name, pins);
    put(root, lockPath, JSON.stringify(pins));
  }
  return { root, targetRoot: join(root, "deployment", "skills", "frontend") };
}

function expectFailure(action, code, paths) {
  let failure;
  try {
    action();
  } catch (error) {
    if (!(error instanceof FrontendMaterializationError)) throw error;
    failure = error;
  }
  expect(failure?.code).toBe(code);
  if (paths) expect(failure?.paths).toEqual(paths);
}

test("Git stores source pins and OMP guides instead of generated reference bodies", () => {
  const tracked = new Set(git(repositoryRoot, "ls-files", "--", "skills/frontend").split("\n"));
  const generated = Object.keys(thirdPartyMaterializeMap()).map(path => `skills/frontend/${path}`);
  const gitlinks = git(repositoryRoot, "ls-files", "--stage", "--", "upstream/skills").split("\n");

  expect(generated.filter(path => tracked.has(path))).toEqual([]);
  for (const guide of designOriginals) expect(tracked.has(`skills/frontend/references/design/${guide}`)).toBe(true);
  expect(tracked.has("skills/frontend/references/ui-ux-db/README.md")).toBe(true);
  expect(gitlinks.map(line => line.match(/^160000 [0-9a-f]{40,64} 0\tupstream\/skills\/([^/]+)$/)?.[1]).sort())
    .toEqual(upstreamNames.filter(name => !Object.hasOwn(lockedSources, name)).sort());
  expect(Object.keys(readSourceLocks(repositoryRoot)).sort()).toEqual(Object.keys(lockedSources).sort());
});

test("materializes allowlisted source bytes into an offline tree and preserves unowned files", () => {
  const { root, targetRoot } = fixture();
  const retained = ["references/ui-ux-db/README.md", "references/ui-ux-db/data/local.csv", "references/design/README.md", "references/designpowers/vendor/local-notes.txt"];
  for (const path of retained) put(targetRoot, path, `local:${path}`);

  const result = materializeFrontendRefs({ repoRoot: root, targetRoot });

  const map = thirdPartyMaterializeMap();
  expect(result.materialized).toBe(Object.keys(map).length);
  for (const [target, { upstream, source }] of Object.entries(map)) {
    if (target === "references/design/taste-skill.md") continue;
    expect(readFileSync(join(targetRoot, target))).toEqual(readFileSync(join(root, "upstream", "skills", upstream, source)));
  }
  for (const path of retained) expect(readFileSync(join(targetRoot, path), "utf8")).toBe(`local:${path}`);
  expect(existsSync(join(targetRoot, "references/design/gpt-tasteskill.md"))).toBe(false);
  expect(existsSync(join(targetRoot, "references/designpowers/vendor/skills/accessible-content/SKILL.md"))).toBe(false);
  expect(existsSync(join(root, "skills"))).toBe(false);
});

test("refuses an uninitialized submodule before creating output", () => {
  const { root, targetRoot } = fixture();
  rmSync(join(root, "upstream/skills/designpowers"), { recursive: true });

  expectFailure(() => materializeFrontendRefs({ repoRoot: root, targetRoot }), "uninitialized", ["upstream/skills/designpowers"]);

  expect(existsSync(targetRoot)).toBe(false);
});

test("validates the final source before changing an existing output", () => {
  const missing = "designpowers/agents/motion-designer.md";
  const { root, targetRoot } = fixture({ omit: missing });
  put(targetRoot, "references/design/airbnb.md", "previous generated revision");

  expectFailure(() => materializeFrontendRefs({ repoRoot: root, targetRoot }), "missing-source", [join(root, "upstream/skills", missing)]);

  expect(readdirSync(join(targetRoot, "references/design"))).toEqual(["airbnb.md"]);
  expect(readFileSync(join(targetRoot, "references/design/airbnb.md"), "utf8")).toBe("previous generated revision");
});

test.each(["tracked", "untracked"])("refuses %s source edits without changing output", (kind) => {
  const { root, targetRoot } = fixture();
  put(root, `upstream/skills/open-design/${kind === "tracked" ? "design-systems/apple/DESIGN.md" : "local.txt"}`, "local source edit");

  expectFailure(() => materializeFrontendRefs({ repoRoot: root, targetRoot }), "dirty-source", ["upstream/skills/open-design"]);

  expect(existsSync(targetRoot)).toBe(false);
});

test.each(["open-design", "imagegen-skills"])("uses the recorded pin for %s rather than a different clean HEAD", (name) => {
  const { root, targetRoot } = fixture();
  const module = join(root, "upstream", "skills", name);
  put(module, "new.txt", "new clean revision");
  git(module, "add", ".");
  git(module, "commit", "--quiet", "-m", "Unpinned revision");

  expectFailure(() => materializeFrontendRefs({ repoRoot: root, targetRoot }), "pin-mismatch", [`upstream/skills/${name}`]);

  expect(existsSync(targetRoot)).toBe(false);
});

test("explicit regeneration replaces owned outputs while preserving the OMP guide", () => {
  const { root, targetRoot } = fixture();
  const target = "references/designpowers/vendor/agents/motion-designer.md";
  put(targetRoot, target, "old generated revision");
  put(targetRoot, "references/ui-ux-db/README.md", "OMP guide");

  materializeFrontendRefs({ repoRoot: root, targetRoot });

  expect(readFileSync(join(targetRoot, target))).toEqual(readFileSync(join(root, "upstream/skills/designpowers/agents/motion-designer.md")));
  expect(readFileSync(join(targetRoot, "references/ui-ux-db/README.md"), "utf8")).toBe("OMP guide");
});

test.each([
  ["file", "references/designpowers/vendor/agents/motion-designer.md"],
  ["shared directory", "references/designpowers/vendor/agents"],
  ["root", ""],
])("rejects a generated destination symlink at its %s before replacing output", (kind, relativePath) => {
  const { root, targetRoot } = fixture();
  const target = join(targetRoot, relativePath);
  const unowned = join(root, "unowned");
  const previous = "references/design/airbnb.md";
  if (kind === "file") writeFileSync(unowned, "keep this file");
  else mkdirSync(unowned);
  if (kind !== "root") put(targetRoot, previous, "previous generated revision");
  mkdirSync(dirname(target), { recursive: true });
  symlinkSync(unowned, target);

  expectFailure(() => materializeFrontendRefs({ repoRoot: root, targetRoot }), "output-path", [target]);

  if (kind === "file") expect(readFileSync(unowned, "utf8")).toBe("keep this file");
  else expect(readdirSync(unowned)).toEqual([]);
  if (kind !== "root") expect(readFileSync(join(targetRoot, previous), "utf8")).toBe("previous generated revision");
});

test.each([
  ["plain colon", "description: Use when: designing", 'description: "Use when: designing"'],
  ["quoted", 'description: "Already: quoted"', 'description: "Already: quoted"'],
  ["block", "description: |\n  Multiline: text", "description: |\n  Multiline: text"],
  ["flow", "description: [first, second]", "description: [first, second]"],
])("normalizes only eligible designpowers frontmatter (%s)", (_name, description, expected) => {
  const source = `---\nname: fixture\n${description}\n---\n\ndescription: Body stays: unchanged\n`;
  const { root, targetRoot } = fixture({ contents: new Map([
    ["designpowers/skills/accessible-content/SKILL.md", source],
    ["taste-skill-classics/skills/minimalist-skill/SKILL.md", source],
  ]) });

  materializeFrontendRefs({ repoRoot: root, targetRoot });

  expect(readFileSync(join(targetRoot, "references/designpowers/vendor/skills/accessible-content/reference.md"), "utf8"))
    .toBe(`---\nname: fixture\n${expected}\n---\n\ndescription: Body stays: unchanged\n`);
  expect(readFileSync(join(targetRoot, "references/design/minimalist-skill.md"), "utf8")).toBe(source);
});

test("preserves the moved source bodies and strips Taste Skill frontmatter", () => {
  const tasteBody = "# Tasteskill\n\n---\n\nExample setting: `hooks:`\n";
  const { root, targetRoot } = fixture({ contents: new Map([
    ["taste-skill/skills/taste-skill/SKILL.md", `---\nname: design-taste-frontend\nhooks:\n  Stop: []\n---\n\n${tasteBody}`],
    ["taste-skill-classics/skills/soft-skill/SKILL.md", "# Soft skill from Classics\n"],
    ["imagegen-skills/skills/image-to-code/SKILL.md", "# Image to code from Imagegen Skills\n"],
  ]) });

  materializeFrontendRefs({ repoRoot: root, targetRoot });

  const design = join(targetRoot, "references/design");
  const taste = readFileSync(join(design, "taste-skill.md"), "utf8");
  expect(/^---\r?\n/.test(taste)).toBe(false);
  expect(taste.slice(-tasteBody.length)).toBe(tasteBody);
  expect(readFileSync(join(design, "soft-skill.md")))
    .toEqual(readFileSync(join(root, "upstream/skills/taste-skill-classics/skills/soft-skill/SKILL.md")));
  expect(readFileSync(join(design, "image-to-code-skill.md")))
    .toEqual(readFileSync(join(root, "upstream/skills/imagegen-skills/skills/image-to-code/SKILL.md")));
  expect(existsSync(join(design, "redesign-skill.md"))).toBe(false);
  expect(existsSync(join(design, "output-skill.md"))).toBe(false);
});

test("materialization replaces both upstream image policies and preserves adjacent reference links", () => {
  const source = [
    "---",
    "name: image-to-code",
    "description: Upstream generation policy",
    "---",
    "",
    "IMPORTANT:",
    "For visual website tasks, you must first generate the design image(s) yourself.",
    "Do not skip image generation when image generation is available.",
    "",
    "---",
    "",
    "## 2. MANDATORY IMAGE-FIRST RULE",
    "",
    "For website design requests where visual quality matters, image generation is mandatory first.",
    "",
    "---",
    "",
    "## Analysis",
    "Before implementing anything, deeply analyze the generated image(s).",
    "[Example](example.png)",
  ].join("\n");
  const { root, targetRoot } = fixture({ contents: new Map([
    ["imagegen-skills/skills/image-to-code/SKILL.md", source],
  ]) });
  materializeFrontendRefs({ repoRoot: root, targetRoot });

  const output = "references/design/image-to-code-skill.md";
  const guide = readFileSync(join(targetRoot, output), "utf8");
  const links = Array.from(guide.matchAll(/`(\.\.\/[^`\n]+\.md)`|\]\(([^)]+)\)/g), match => match[1] ?? match[2]);
  expect(links).toEqual(["../runtime.md", "example.png"]);

  // Neither the upstream description nor the replaced policies should leak through.
  const variant = source.replace("description: Upstream generation policy", "description: Revised upstream policy")
    .replace("Do not skip image generation when image generation is available.", "A")
    .replace("For website design requests where visual quality matters, image generation is mandatory first.", "B");
  const other = fixture({ contents: new Map([["imagegen-skills/skills/image-to-code/SKILL.md", variant]]) });
  materializeFrontendRefs({ repoRoot: other.root, targetRoot: other.targetRoot });
  expect(readFileSync(join(other.targetRoot, output), "utf8")).toEqual(guide);
});

test("suppresses sibling-import bytecode and regenerates repeatably from the source", () => {
  const source = '#!/usr/bin/env python3\nimport argparse\nfrom core import search\nfrom design_system import generate_design_system\n';
  const { root, targetRoot } = fixture({ contents: new Map([["ui-ux-pro-max/src/ui-ux-pro-max/scripts/search.py", source]]) });

  materializeFrontendRefs({ repoRoot: root, targetRoot });
  materializeFrontendRefs({ repoRoot: root, targetRoot });

  expect(readFileSync(join(targetRoot, "references/ui-ux-db/scripts/search.py"), "utf8"))
    .toBe('#!/usr/bin/env python3\nimport argparse\nimport sys\nsys.dont_write_bytecode = True\nfrom core import search\nfrom design_system import generate_design_system\n');
});
