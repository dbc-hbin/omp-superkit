import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { snapshot, verify } from "./verify-state.mjs";

const workspace = mkdtempSync(join(tmpdir(), "research-checkpoints-"));
try {
  execFileSync("git", ["clone", "--shared", "--no-checkout", "--quiet", process.cwd(), workspace]);
  const baseline = snapshot(workspace);
  const dir = join(workspace, "doc", "super-research", "session-id");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "ledger.jsonl"), "{}\n");
  assert.deepEqual(snapshot(workspace), baseline, "recording a checkpoint keeps the Git capture valid");
  writeFileSync(join(workspace, "doc", "guide.md"), "Product documentation");
  assert.notEqual(snapshot(workspace).worktree_diff, baseline.worktree_diff);

  const source = join(dir, "observed.txt");
  writeFileSync(source, "Captured observation");
  const capture = snapshot(workspace, [source]);
  assert.equal(capture.tree, "explicit-files");
  assert.throws(() => snapshot(workspace, []), /nonempty/);
  const criterion = {
    id: "C1", scenario: "Read the source observation", pass_condition: "The retained source supports the claim",
    expected_evidence: source, status: "pass", evidence: "Observation recorded", artifacts: [source],
    ...capture, adversarial_classes: [{ name: "source independence", status: "pass", evidence: source }],
  };
  const goal = { id: "axis", objective: "Verify the claim", status: "in_progress", depends_on: [], criteria: [criterion] };
  const state = { schema_version: 1, run_id: "session-id", objective: "Answer the question", when_to_stop: "Cited answer delivered", goals: [goal] };
  const check = (data) => verify(data, { goalId: "axis", cwd: workspace });
  assert.deepEqual(check(state), { ok: true, criteria_checked: 1 });
  for (const patch of [{ status: "pending" }, { artifacts: [] }, { tree: "stale" }, { expected_evidence: join(dir, "missing") }, { adversarial_classes: [{ name: "source independence", status: "pass" }] }]) {
    assert.throws(() => check({ ...state, goals: [{ ...goal, criteria: [{ ...criterion, ...patch }] }] }));
  }
  assert.throws(() => check({ ...state, goals: [{ ...goal, depends_on: ["axis"] }] }), /cycle/);
  assert.throws(() => check({ ...state, goals: [{ ...goal, depends_on: ["missing"] }] }), /unknown goal dependency/);
  const pending = { ...goal, id: "source", status: "pending" };
  assert.throws(() => check({ ...state, goals: [pending, { ...goal, depends_on: ["source"] }] }), /dependency incomplete/);
  writeFileSync(source, "Changed observation");
  assert.throws(() => check(state), /stale criterion evidence/);
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
console.log("Research checkpoint assertions passed");
