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

test("the Python scaffolder refuses to replace an edited script", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "super-python-"));
  const output = join(temp.path, "mine.py");
  const create = () => Bun.spawnSync([process.execPath, join(root, "programming/scripts/python/new-script.ts"),
    "mine", "--output", output], { cwd: temp.path });
  expect(create().exitCode).toBe(0);
  writeFileSync(output, "# hand edited copy");
  expect(create().exitCode).toBe(1);
  expect(readFileSync(output, "utf8")).toBe("# hand edited copy");
});

test("image-diff compares decoded rows, not Adam7 pass order", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "super-png-"));
  // 1x3 RGB pixels with red values 10,40,90. Adam7 stores the last row before the middle row.
  const reference = join(temp.path, "adam7.png");
  writeFileSync(reference, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAADCAIAAAGquMJDAAAAFElEQVR4nGPgYmBgiGJgYNBgYAAAA2gAjRuNqWoAAAAASUVORK5CYII=", "base64"));
  for (const [encoded, diffPixels] of [
    ["iVBORw0KGgoAAAANSUhEUgAAAAEAAAADCAIAAADdv/LVAAAAFElEQVR4nGPgYmBg0GBgYIhiYAAAAqAAjQiQl2cAAAAASUVORK5CYII=", 0],
    ["iVBORw0KGgoAAAANSUhEUgAAAAEAAAADCAIAAADdv/LVAAAAFElEQVR4nGPgYmBgiGJgYNBgYAAAA2gAjRuNqWoAAAAASUVORK5CYII=", 2],
  ] as const) {
    const actual = join(temp.path, "plain.png");
    writeFileSync(actual, Buffer.from(encoded, "base64"));
    const result = runNode(temp.path, "visual-qa/scripts/visual-qa.mjs", 0, "image-diff", reference, actual);
    expect(JSON.parse(result.stdout.toString())).toMatchObject({ totalPixels: 3, diffPixels });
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
