import { expect, test } from "bun:test";
import { existsSync, lstatSync, mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../../skills");

function runNode(cwd: string, script: string, status: number, ...args: string[]) {
  const result = Bun.spawnSync(["node", join(root, script), ...args], { cwd });
  expect(result.exitCode, `${script}: ${result.stderr}`).toBe(status);
  return result;
}

test("registered skill metadata and relative resource links resolve inside the shipped tree", () => {
  const names = new Set<string>();
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(root, entry.name, "SKILL.md");
    const source = readFileSync(path, "utf8");
    const name = /^name:\s*["']?([^\r\n"']+)/m.exec(source)?.[1];
    expect(name).toBe(entry.name);
    expect(names.has(name!)).toBe(false);
    names.add(name!);
    expect(/^description:\s*\S/m.test(source)).toBe(true);
  }
  expect(names.has("superstack")).toBe(true);
  expect(lstatSync(join(root, "superstack", "ATTRIBUTION.md")).isFile()).toBe(true);
  for (const path of new Bun.Glob("**/*.md").scanSync({ cwd: root, absolute: true })) {
    const source = readFileSync(path, "utf8").replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "").replace(/`[^`\n]*`/g, "");
    for (const match of source.matchAll(/\[[^\]\n]*\]\(([^\s)]+)(?:\s+"[^"]*")?\)/g)) {
      const target = match[1].split("#")[0];
      if (!target || /^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("/")) continue;
      expect({ path, target, exists: existsSync(resolve(dirname(path), decodeURIComponent(target))) }).toEqual({ path, target, exists: true });
    }
  }
});

test("workflow templates resolve the matching SUPER skill resources", () => {
  for (const command of ["superstack", "super-plan", "super-run", "super-research", "super-graph"]) {
    const template = new URL(`../../prompts/${command}.md`, import.meta.url);
    const source = readFileSync(template, "utf8");
    const target = source.split("`")[1];
    expect(target).toBe(`../skills/${command}/SKILL.md`);
    expect(lstatSync(new URL(target, template)).isFile()).toBe(true);
  }
});

test("Research checkpoint and report CLI entry points run under Node", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "super-cli-"));
  writeFileSync(join(temp.path, "inputs.json"), JSON.stringify(["evidence.txt"]));
  writeFileSync(join(temp.path, "evidence.txt"), "Relevant input.");
  for (const [script, args, output] of [
    ["super-research/scripts/verify-state.mjs", ["snapshot-files", "inputs.json"], { tree: "explicit-files", capture_inputs: ["evidence.txt"] }],
    ["super-research/scripts/report-tools.mjs", ["--help", "--json"], { commands: expect.arrayContaining(["fact verify", "outcome verify"]) }],
  ] as const) {
    expect(lstatSync(join(root, script)).isFile()).toBe(true); // npm does not include symlinks
    const result = runNode(temp.path, script, 0, ...args);
    expect(result.stderr.toString(), script).toBe("");
    expect(JSON.parse(result.stdout.toString())).toMatchObject(output);
  }
});

test("shipped TUI evidence CLI measures ANSI CJK widths and rejects invalid dimensions", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "omp-skill-cli-"));
  const visual = (status: number, ...args: string[]) => runNode(process.cwd(), "visual-qa/scripts/visual-qa.mjs", status, ...args);
  const capture = join(temp.path, "capture.txt");
  writeFileSync(capture, "\u001b[31m한글\u001b[0m\nabcde\n");
  const grid = visual(0, "tui-check", capture, "--cols", "4");
  expect(JSON.parse(grid.stdout.toString())).toMatchObject({ maxWidth: 5, lineWidths: [4, 5], overflowLines: [{ line: 2, width: 5 }], wideCharColumns: [0, 2], hasAnsi: true });
  visual(1, "tui-check", capture, "--cols", "0");
  const png = join(temp.path, "pixel.png");
  writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64"));
  const identical = visual(0, "image-diff", png, png);
  expect(JSON.parse(identical.stdout.toString())).toMatchObject({ dimensionsMatch: true, totalPixels: 1, diffPixels: 0, similarityScore: 100, alphaChannelIntact: true });
  writeFileSync(capture, "not a PNG");
  visual(1, "image-diff", capture, capture);
});
