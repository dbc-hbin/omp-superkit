import { afterEach, expect, setDefaultTimeout, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cliPath = fileURLToPath(new URL("../../skills/super-research/scripts/report-tools.mjs", import.meta.url));
const checkpointPath = fileURLToPath(new URL("../../skills/super-research/scripts/verify-state.mjs", import.meta.url));
// Cases run the CLI in a fresh Node process per step; on Windows a long case exceeds Bun's 5s default.
setDefaultTimeout(30_000);

const roots: string[] = [];
const origin = "https://example.org/annual-review";
const count = "The venue welcomed 12.5 million visitors.";
const excerpt = "Demand exceeded expectations.";
const countBlock = "The venue welcomed 12.5 million visitors [S1].";
const quoteBlock = `The review says “${excerpt}” [S1].`;

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { force: true, recursive: true });
});

function dossier() {
  const root = mkdtempSync(join(tmpdir(), "omp-research-fidelity-"));
  roots.push(root);
  const dir = join(root, "host-session-research");
  mkdirSync(dir);
  const cli = (...args: string[]) => spawnSync("node", [cliPath, ...args, "--session-dir", dir], { encoding: "utf8" });
  const succeed = (...args: string[]) => {
    const result = cli(...args);
    expect(result.status, result.error?.message ?? result.stderr).toBe(0);
    return JSON.parse(result.stdout);
  };
  const write = (name: string, contents: string) => {
    const path = join(dir, name);
    writeFileSync(path, contents);
    return path;
  };
  const bind = (rows: readonly object[]) => write("bindings.json", JSON.stringify(rows));
  return { dir, cli, succeed, write, bind };
}

function sourcedDossier(format: "html" | "md" = "html") {
  const session = dossier();
  const { succeed, write, bind } = session;
  const source = write("observed.html", `<article><p>${count}</p><p>${excerpt}</p><p>Attendance rose by 8%.</p><p>Return: &minus;9%.</p></article>`);
  write("sources-ledger.md", `[S1] ${origin} Annual review\n`);
  succeed("source", "snapshot", "S1", "--input", source, "--origin", origin);
  const report = write(`report.${format}`, format === "html"
    ? `<p>The venue welcomed <strong>12.5 million visitors</strong> [S1].</p><p>The review says <q>${excerpt}</q> [S1].</p>`
    : `The venue welcomed **12.5 million visitors** [S1].\n\n> ${excerpt} [S1]\n`);
  const rows = [
    { kind: "number", block: countBlock, value: "12.5 million visitors", source: "S1", excerpt: count },
    { kind: "quote", block: format === "html" ? quoteBlock : `${excerpt} [S1]`, value: excerpt, source: "S1", excerpt },
  ];
  return { ...session, report, rows, bindings: bind(rows), format };
}

function failure(result: ReturnType<ReturnType<typeof dossier>["cli"]>, codes: string[]) {
  expect(result.status, result.error?.message ?? result.stderr).toBe(1);
  expect(JSON.parse(result.stdout).problems.map((item: { code: string }) => item.code)).toEqual(codes);
}

test.each(["html", "md"] as const)("delivers the exact source-backed %s edition at outcome finish", (format) => {
  const { report, bindings, succeed } = sourcedDossier(format);
  succeed("outcome", "init", "--promised", format, "--now", "2026-10-18T12:00:00.000Z");
  succeed("fact", "verify", report, "--bindings", bindings);
  succeed("outcome", "set", format, "delivered", "--path", report);

  const outcome = succeed("outcome", "finish", "--now", "2026-10-18T12:15:00.000Z");

  expect(outcome.elapsedMinutes).toBe(15);
  expect(outcome.editions).toEqual([{ format, path: report, fidelity: "verified_source_text", facts: 2 }]);
});

test("final research checkpoint checks its finished outcome and current edition evidence", () => {
  const { dir, report, bindings, succeed, write } = sourcedDossier("md");
  const checkpoint = (...args: string[]) => spawnSync("node", [checkpointPath, ...args], { cwd: dir, encoding: "utf8" });
  const inputs = write("inputs.json", JSON.stringify([bindings]));
  const capture = checkpoint("snapshot-files", inputs);
  expect(capture.status, capture.stderr).toBe(0);
  const criterion = {
    id: "claims", scenario: "Check the bound report", pass_condition: "Cited findings match retained observations",
    expected_evidence: bindings, artifacts: [bindings], evidence: "Compared the retained source and report",
    status: "pass", adversarial_classes: [{ name: "source attribution", status: "pass", evidence: bindings }],
    ...JSON.parse(capture.stdout),
  };
  const goals = write("goals.json", JSON.stringify({
    schema_version: 1, run_id: "host-session-research", status: "active", objective: "Deliver a cited report", when_to_stop: "Delivery resolved",
    goals: [{ id: "delivery", objective: "Verify delivery", status: "complete", criteria: [criterion] }],
  }));
  write("brief.md", "Deliver a cited report for host-session-research.");
  const ledger = write("ledger.jsonl", JSON.stringify({ goal: "delivery", criterion: "claims", result: "pass", evidence: bindings }) + "\n");
  succeed("outcome", "init", "--promised", "md,pdf");
  expect(checkpoint(goals, "--final").stderr).toContain("research outcome unfinished");
  succeed("fact", "verify", report, "--bindings", bindings);
  succeed("outcome", "set", "md", "delivered", "--path", report);
  succeed("outcome", "set", "pdf", "blocked_capability", "--reason", "Converter unavailable");
  succeed("outcome", "finish");
  const final = checkpoint(goals, "--final");
  expect(final.status, final.stderr).toBe(0);
  expect(JSON.parse(final.stdout).criteria_checked).toBe(1);
  const active = JSON.parse(readFileSync(goals, "utf8"));
  for (const override of [{ status: "cancelled" }, { status: "paused" }, { status: "blocked" }, { run_id: "different-session" }]) {
    write("goals.json", JSON.stringify({ ...active, ...override }));
    expect(checkpoint(goals, "--final").status, JSON.stringify(override)).toBe(1);
  }
  write("goals.json", JSON.stringify(active));
  const retainedLedger = readFileSync(ledger, "utf8");
  rmSync(ledger);
  expect(checkpoint(goals, "--final").status).toBe(1);
  write("ledger.jsonl", retainedLedger);
  const manifest = () => JSON.parse(readFileSync(join(dir, "outcome.json"), "utf8"));
  const render = write("render.txt", "Page capture");
  for (const update of [
    ["outcome", "set", "pdf", "skipped", "--reason", "Print edition cancelled"],
    ["outcome", "gate", "proofread", "pass"],
    ["outcome", "render", render, "--page", "1"],
    ["repair", "decide", "--format", "md", "--state", join(dir, "repair.json"), "--defects", write("defects.json", "[]")],
  ]) {
    succeed(...update);
    expect(manifest()).toMatchObject({ finishedAt: null, elapsedMinutes: null, sources: null });
    expect(checkpoint(goals, "--final").stderr).toContain("research outcome unfinished");
    const closed = succeed("outcome", "finish");
    expect(manifest()).toMatchObject({ finishedAt: closed.finishedAt, elapsedMinutes: closed.elapsedMinutes, sources: { total: 1, domains: 1 } });
  }
  succeed("outcome", "render", render, "--page", "1");
  succeed("outcome", "gate", "proofread", "pass");
  expect(checkpoint(goals, "--final").status).toBe(0);
  writeFileSync(report, "Changed report edition");
  const changed = checkpoint(goals, "--final");
  expect(changed.status).toBe(1);
  expect(changed.stderr).toContain("checked artifact bytes changed");
});

test.each([
  { value: "12.5 billion visitors", sourceExcerpt: count, kind: "number", issue: "number_mismatch" },
  { value: "12.5 million dollars", sourceExcerpt: count, kind: "number", issue: "number_mismatch" },
  { value: "8 percentage points", sourceExcerpt: "Attendance rose by 8%.", kind: "number", issue: "number_mismatch" },
  { value: "9%", sourceExcerpt: "9%", kind: "number", issue: "number_mismatch" },
  { value: "9%", sourceExcerpt: "9%", kind: "quote", issue: "quote_mismatch" },
  { value: "12.5", sourceExcerpt: count, kind: "number", issue: "number_mismatch" },
  { value: "12.5", sourceExcerpt: count, kind: "quote", issue: "quote_mismatch" },
  { value: "Demand met expectations.", sourceExcerpt: excerpt, kind: "quote", issue: "quote_mismatch" },
] as const)("rejects $value even when the report's binding is changed to match it", ({ value, sourceExcerpt, kind, issue }) => {
  const { bind, cli, write } = sourcedDossier();
  const block = kind === "quote" ? `“${value}” [S1]` : `${value} [S1]`;
  const report = write("changed.html", `<p>${block}</p>`);
  const bindings = bind([{ kind, block, value, source: "S1", excerpt: sourceExcerpt }]);

  failure(cli("fact", "verify", report, "--bindings", bindings), [issue]);
});

test("finds unbound mentions regardless of an empty binding file or a citation", () => {
  const { bind, cli, report } = sourcedDossier();

  failure(cli("fact", "verify", report, "--bindings", bind([])), ["unbound_number", "unbound_quote"]);
});

test.each([
  { label: "negative currency", source: "$5", display: "-$5", value: "$5", kind: "number" },
  { label: "compound unit", source: "12 million square feet", display: "12 million square miles", value: "12 million square", kind: "number" },
  { label: "quoted contraction", source: "We can deliver.", display: "‘We can’t deliver.’", value: "We can", kind: "quote" },
  { label: "literal intraword underscores", source: "featureflagenabled", display: "“feature_flag_enabled”", value: "featureflagenabled", kind: "quote" },
])("does not accept a partial or misprojected $label binding", ({ source, display, value, kind }) => {
  const { cli, bind, succeed, write } = dossier();
  write("sources-ledger.md", `[S1] ${origin}\n`);
  succeed("source", "snapshot", "S1", "--input", write("source.txt", source), "--origin", origin);
  const report = write("report.md", `${display} [S1]`);
  const block = `${display.replaceAll("_", "")} [S1]`;
  const result = cli("fact", "verify", report, "--bindings", bind([{ kind, block, value, source: "S1", excerpt: source }]));
  expect(result.status).toBe(1);
  expect(JSON.parse(result.stdout).ok).toBe(false);
});

test.each([
  ["entities.html", "<p>&ldquo;Measured elsewhere.&rdquo;</p>", "unbound_quote"],
  ["wrapped.txt", "“Measured\nelsewhere.”\n", "unbound_quote"],
  ["pre.html", "<h1>Summary</h1><pre>Latency: 900 ms</pre>", "unbound_number"],
  ["fence.md", "# Summary\n\n```\nLatency: 900 ms\n```\n", "unbound_number"],
])("inspects displayed facts in %s without a binding", (file, contents, issue) => {
  const { cli, write, bind } = dossier();
  failure(cli("fact", "verify", write(file, contents), "--bindings", bind([])), [issue]);
});

test("rejects exchanged source markers even when both sources occur in the report paragraph", () => {
  const { cli, succeed, write, bind } = dossier();
  write("sources-ledger.md", `[S1] ${origin}/first\n[S2] ${origin}/second\n`);
  succeed("source", "snapshot", "S1", "--input", write("first.txt", "Alpha."), "--origin", `${origin}/first`);
  succeed("source", "snapshot", "S2", "--input", write("second.txt", "Beta."), "--origin", `${origin}/second`);
  const block = "“Alpha.” [S2]. “Beta.” [S1].";
  const bindings = bind([["Alpha.", "S1"], ["Beta.", "S2"]].map(([value, source]) => ({
    kind: "quote", block, value, source, excerpt: value,
  })));
  failure(cli("fact", "verify", write("report.md", block), "--bindings", bindings), ["binding_citation_ambiguous", "binding_citation_ambiguous"]);
});

test("does not borrow a bare value from a differently labeled single-column table", () => {
  const { cli, succeed, write, bind } = dossier();
  write("sources-ledger.md", `[S1] ${origin}\n`);
  succeed("source", "snapshot", "S1", "--input", write("source.txt", "The count was 12."), "--origin", origin);
  const report = write("report.html", "<table><tr><th>USD millions</th></tr><tr><td>12 [S1]</td></tr></table>");
  const bindings = bind([{ kind: "number", block: "12 [S1]", value: "12", source: "S1", excerpt: "The count was 12." }]);
  failure(cli("fact", "verify", report, "--bindings", bindings), ["table_unit_missing"]);
});

test("binds a standalone calendar year when surrounding prose is reordered", () => {
  const { succeed, write, bind } = dossier();
  write("sources-ledger.md", `[S1] ${origin}\n`);
  const excerpt = "In 2024 revenue grew.";
  succeed("source", "snapshot", "S1", "--input", write("source.txt", excerpt), "--origin", origin);
  const block = "Revenue grew in 2024 [S1].";
  const verified = succeed("fact", "verify", write("report.md", block), "--bindings", bind([{ kind: "number", block, value: "2024", source: "S1", excerpt }]));
  expect(verified.ok).toBe(true);
});

test("will not finalize a v1 manifest with old pass labels and no fidelity receipt", () => {
  const { cli, dir, succeed, write } = dossier();
  const report = write("legacy.md", "The venue welcomed 12.5 million visitors [S1].\n");
  succeed("outcome", "init", "--promised", "md");
  succeed("outcome", "set", "md", "delivered", "--path", report);
  succeed("outcome", "gate", "proofread", "pass");
  const manifest = readFileSync(join(dir, "outcome.json"), "utf8");

  failure(cli("outcome", "finish"), ["fidelity_receipt_missing"]);

  expect(readFileSync(join(dir, "outcome.json"), "utf8")).toBe(manifest);
});

test.each([
  { changed: "edition", issue: "artifact_changed" },
  { changed: "receipt", issue: "fidelity_receipt_missing" },
  { changed: "source", issue: "snapshot_missing" },
  { changed: "source attribution", issue: "source_attribution" },
  { changed: "bindings", issue: "bindings_changed" },
] as const)("fails outcome verify after $changed no longer matches the original evidence", ({ changed, issue }) => {
  const { bind, bindings, cli, dir, report, rows, succeed, write } = sourcedDossier();
  succeed("outcome", "init", "--promised", "html");
  succeed("outcome", "set", "html", "delivered", "--path", report);
  const { receipt } = succeed("fact", "verify", report, "--bindings", bindings);
  if (changed === "edition") write("report.html", readFileSync(report, "utf8").replace("12.5", "99.9"));
  if (changed === "receipt") rmSync(receipt);
  if (changed === "source") rmSync(join(dir, "source-snapshots", "S1", "raw"));
  if (changed === "source attribution") write("sources-ledger.md", "[S1] https://example.net/different Annual review\n");
  if (changed === "bindings") bind(rows.slice(1));

  failure(cli("outcome", "verify"), [issue]);
});

test.each([
  { issue: "unknown", ledger: `[S1] ${origin}\n` },
  { issue: "duplicate", ledger: `[S999] ${origin}\n[Source 999] ${origin}\n` },
  { issue: "duplicate without an origin", ledger: `[S999]\n[S999] ${origin}\n` },
  { issue: "invalid origin", ledger: "[S999] relative/path\n" },
])("rejects a qualitative citation when its ledger entry is $issue", ({ ledger }) => {
  const { cli, write, bind } = dossier();
  write("sources-ledger.md", ledger);
  const report = write("report.md", "Demand exceeded expectations. [S999]\n");

  failure(cli("fact", "verify", report, "--bindings", bind([])), ["source_attribution"]);
});

test("verifies registered qualitative citations without snapshots and rechecks the ledger at delivery", () => {
  const { cli, succeed, write, bind } = dossier();
  const report = write("report.html", "<p>Demand exceeded expectations. [Source 1]</p>");
  write("sources-ledger.md", `[S1] ${origin} Annual review\n`);
  succeed("outcome", "init", "--promised", "html");
  succeed("outcome", "set", "html", "delivered", "--path", report);
  succeed("fact", "verify", report, "--bindings", bind([]));
  expect(succeed("outcome", "verify").editions).toEqual([{ format: "html", path: report, fidelity: "verified_source_text", facts: 0 }]);

  write("sources-ledger.md", "[S1] https://other.example/replacement\n");
  failure(cli("outcome", "verify"), ["fidelity_receipt_changed"]);
  write("sources-ledger.md", `[S2] ${origin}\n`);
  failure(cli("outcome", "verify"), ["source_attribution"]);
});

test("retries preserve the run's promises, completed clock and registered source counts", () => {
  const { dir, cli, succeed, write } = dossier();
  const config = ["--promised", "md", "--lane", "no-format"];
  succeed("outcome", "init", ...config, "--now", "2026-10-18T12:00:00Z");
  write("sources-ledger.md", `[S1] ${origin} Mentioned https://other.example/ in notes\n[S2] </local/path with spaces> Related https://third.example/\n`);
  succeed("outcome", "set", "md", "failed", "--reason", "Source unavailable");
  const finished = succeed("outcome", "finish", "--now", "2026-10-18T12:10:00Z");
  expect(finished.sources).toEqual({ total: 2, domains: 1 });
  expect(succeed("outcome", "briefing", "--json", "--now", "2026-10-19T12:10:00Z").minutes).toBe(10);
  expect(succeed("outcome", "finish", "--now", "2026-10-19T12:10:00Z").finishedAt).toBe(finished.finishedAt);
  const saved = readFileSync(join(dir, "outcome.json"), "utf8");
  succeed("outcome", "init", ...config);
  expect(cli("outcome", "init", "--promised", "pdf").status).not.toBe(0);
  expect(readFileSync(join(dir, "outcome.json"), "utf8")).toBe(saved);
});

test("only retained nonempty renders count as delivery evidence", () => {
  const { dir, cli, succeed, write } = dossier();
  succeed("outcome", "init", "--promised", "pdf");
  succeed("outcome", "set", "pdf", "failed", "--reason", "No converter");
  const render = join(dir, "capture.png");
  expect(cli("outcome", "render", render, "--page", "1").status).not.toBe(0);
  write("capture.png", "");
  expect(cli("outcome", "render", render, "--page", "1").status).not.toBe(0);
  write("capture.png", "Retained capture");
  succeed("outcome", "render", render, "--page", "1");
  succeed("outcome", "finish");
  rmSync(render);
  failure(cli("outcome", "verify"), ["render_missing"]);
});

test("outstanding repairs block their own delivered edition until resolved", () => {
  const { dir, cli, succeed, report, bindings, write } = sourcedDossier("md");
  succeed("outcome", "init", "--promised", "md,pdf");
  succeed("fact", "verify", report, "--bindings", bindings);
  succeed("outcome", "set", "md", "delivered", "--path", report);
  succeed("outcome", "set", "pdf", "failed", "--reason", "Page integrity check failed");
  const defects = write("defects.json", JSON.stringify([{ code: "missing_citation_section" }]));
  const unused = join(dir, "unassigned.json");
  const before = readFileSync(join(dir, "outcome.json"), "utf8");
  for (const selection of [[], ["--format", "html"]]) {
    expect(cli("repair", "decide", ...selection, "--state", unused, "--defects", defects).status).toBe(2);
    expect(existsSync(unused)).toBe(false);
    expect(readFileSync(join(dir, "outcome.json"), "utf8")).toBe(before);
  }
  const repair = (format: string) => cli("repair", "decide", "--format", format, "--state", join(dir, format + "-repair.json"), "--defects", defects, "--artifact-bytes", "600", "--renders", "1");
  expect(repair("pdf").status).toBe(0);
  expect(repair("pdf").status).toBe(1);
  expect(cli("repair", "decide", "--format", "md", "--state", join(dir, "pdf-repair.json"), "--defects", defects).status).toBe(2);
  succeed("outcome", "finish");
  expect(repair("md").status).toBe(0);
  failure(cli("outcome", "verify"), ["repair_unresolved"]);
  expect(repair("md").status).toBe(1);
  succeed("outcome", "set", "md", "delivered", "--path", report);
  failure(cli("outcome", "finish"), ["repair_unresolved"]);
  write("defects.json", "[]");
  expect(repair("pdf").status).toBe(0);
  failure(cli("outcome", "finish"), ["repair_unresolved"]);
  expect(repair("md").status).toBe(0);
  succeed("outcome", "finish");
  write("defects.json", JSON.stringify([{ code: "image_missing_alt" }]));
  expect(repair("md").status).toBe(0);
  const remaining = repair("md");
  expect(JSON.parse(remaining.stdout).decision.action).toBe("deliver");
  succeed("outcome", "finish");
});

test("a post without numbers or quotes verifies without inventing source bindings", () => {
  const { bind, succeed, write } = dossier();
  const report = write("post.txt", "We could not establish a causal relationship.\n");
  succeed("outcome", "init", "--promised", "post");
  succeed("outcome", "set", "post", "delivered", "--path", report);
  succeed("fact", "verify", report, "--bindings", bind([]));

  expect(succeed("outcome", "verify").editions).toEqual([{ format: "post", path: report, fidelity: "verified_source_text", facts: 0 }]);
});

test("an inspected rendered derivative is bound to the source receipt but not reported as automatically verified", () => {
  const { bindings, report, succeed, write } = sourcedDossier("md");
  const derivative = write("report.tex", "\\documentclass{article}\n\\begin{document}\nThe venue welcomed 12.5 million visitors [S1].\n\\begin{quote}Demand exceeded expectations.\\end{quote}\n\\end{document}\n");
  const inspection = write("inspect.txt", "Compared the amount and quote in the TeX edition to the source edition.\n");
  succeed("outcome", "init", "--promised", "latex");
  succeed("fact", "verify", report, "--bindings", bindings);
  succeed("fact", "derivative", derivative, "--from", report, "--inspection", inspection);
  succeed("outcome", "set", "latex", "delivered", "--path", derivative);

  expect(succeed("outcome", "verify").editions).toEqual([
    { format: "latex", path: derivative, fidelity: "attested_derivative", from: report, inspection },
  ]);
});

// Windows refuses to replace a file while any other handle has it open, even briefly for a scan.
const holdTarget = new URL("../fixtures/hold-rename-target.mjs", import.meta.url).href;
const cliWithHeldTarget = (hold: "transient" | "persistent", dir: string, ...args: string[]) =>
  spawnSync("node", ["--import", holdTarget, cliPath, ...args, "--session-dir", dir], {
    encoding: "utf8", env: { ...process.env, HOLD_RENAME_TARGET: hold },
  });

test.skipIf(process.platform !== "win32")("replaces the outcome and the receipt once a transient holder lets go", () => {
  const { bind, dir, succeed, write } = dossier();
  const report = write("post.txt", "We could not establish a causal relationship.\n");
  succeed("outcome", "init", "--promised", "post");
  const bindings = bind([]);
  succeed("fact", "verify", report, "--bindings", bindings);

  const gate = cliWithHeldTarget("transient", dir, "outcome", "gate", "static", "pass");
  const receipt = cliWithHeldTarget("transient", dir, "fact", "verify", report, "--bindings", bindings);

  expect([gate.status, receipt.status], gate.stderr + receipt.stderr).toEqual([0, 0]);
  expect(JSON.parse(readFileSync(join(dir, "outcome.json"), "utf8")).gates.static).toBe("pass");
});

test.skipIf(process.platform !== "win32")("reports a target that stays locked and keeps the previous outcome", () => {
  const { dir, succeed } = dossier();
  succeed("outcome", "init", "--promised", "post");
  const before = readFileSync(join(dir, "outcome.json"), "utf8");

  const result = cliWithHeldTarget("persistent", dir, "outcome", "gate", "static", "pass");

  expect(result.status).toBe(2);
  expect(result.stderr).toContain("EPERM");
  expect(readFileSync(join(dir, "outcome.json"), "utf8")).toBe(before);
  expect(readdirSync(dir)).toEqual(["outcome.json"]);
});
