import { afterEach, beforeEach, expect, setDefaultTimeout, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { updateCheckout } from "../../src/cli";

// Each case runs real Git and Bun processes, which start slowly on Windows.
setDefaultTimeout(30_000);

let root: string;
let source: string;
let checkout: string;

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const built = () => readFileSync(join(checkout, "built.txt"), "utf8");

function release(version: string, build: string) {
  writeFileSync(join(source, "package.json"), JSON.stringify({ version, scripts: { build: "bun build.mjs" } }));
  writeFileSync(join(source, "build.mjs"), build);
  git(source, "add", "-A");
  git(source, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", version);
  git(source, "-c", "tag.gpgsign=false", "tag", `v${version}`);
}
const writes = (version: string) => `await Bun.write("built.txt", "${version}");`;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "superkit-cli-"));
  source = join(root, "source");
  checkout = join(root, "checkout");
  mkdirSync(join(source, "upstream"), { recursive: true });
  git(source, "init", "-q", "-b", "main");
  writeFileSync(join(source, ".gitignore"), "built.txt\n");
  writeFileSync(join(source, "upstream", "frontend-source-pins.mjs"), "");
  release("1.0.0", writes("1.0.0"));
  git(root, "clone", "-q", source, checkout);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test("a newer release is checked out and rebuilt; the same release changes nothing", () => {
  release("1.1.0", writes("1.1.0"));
  writeFileSync(join(checkout, "bun.lock"), "local");
  expect(updateCheckout(checkout, "v1.1.0", source)).toBe(true);
  expect(readFileSync(join(checkout, "bun.lock"), "utf8")).toBe("local");
  expect(git(checkout, "describe", "--tags")).toBe("v1.1.0");
  expect(built()).toBe("1.1.0");
  rmSync(join(checkout, "built.txt"));
  expect(updateCheckout(checkout, "v1.1.0", source)).toBe(false);
  expect(existsSync(join(checkout, "built.txt"))).toBe(false);
});

test("a failed rebuild restores the previous branch and its generated files", () => {
  release("1.1.0", `${writes("broken")} process.exit(1);`);
  expect(() => updateCheckout(checkout, "v1.1.0", source)).toThrow();
  expect(git(checkout, "branch", "--show-current")).toBe("main");
  expect(git(checkout, "describe", "--tags")).toBe("v1.0.0");
  expect(built()).toBe("1.0.0");
});

test("local changes stop the update before anything moves", () => {
  release("1.1.0", writes("1.1.0"));
  writeFileSync(join(checkout, "build.mjs"), "// mine");
  expect(() => updateCheckout(checkout, "v1.1.0", source)).toThrow("build.mjs");
  expect(git(checkout, "describe", "--tags")).toBe("v1.0.0");
  expect(readFileSync(join(checkout, "build.mjs"), "utf8")).toBe("// mine");
});

test("an extracted ZIP inside another repository leaves that repository alone", () => {
  const extracted = join(checkout, "omp-superkit");
  mkdirSync(extracted);
  writeFileSync(join(extracted, "package.json"), JSON.stringify({ version: "1.0.0" }));
  expect(() => updateCheckout(extracted, "v1.1.0", source)).toThrow("not a Git checkout");
  expect(git(checkout, "branch", "--show-current")).toBe("main");
});
