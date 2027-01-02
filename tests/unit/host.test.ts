import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { adaptResearchRouting } from "../../src/request/host";
import { createHostProjection } from "../../src/request/host-guidance";
import type { PresetSections } from "../../prompts/models/catalog";
import { renderPreset } from "../../src/request/presets";

const base = `<system-conventions>Host message conventions</system-conventions>
§ Role
Original role
# Engineering
Original coding guidance
§ Runtime
<skills>available skill</skills>
# Internal URLs
agent:// and help://
§ Tool Policy
# General
Original delegation preference
# Tool I/O
Call tools by their exposed names
# Specialized Tools
Edit using the active editing tool
# Delegation
Original fan-out preference
§ Workflow
Original workflow
§ Delivery
Original reporting
§ Memory
Original memory
§ Completion
Original completion
§ Critical
Original critical`;

const delta = { engineering: "MODEL_ENGINEERING" };
const marked = (text: string) => `\n\n<omp-model-preset>\n${text}\n</omp-model-preset>`;

function project(template: string, sections: PresetSections = delta) {
  const result = createHostProjection(template, { sections });
  if (!result) throw new Error("Expected a recognized native base");
  return result;
}

test("headerless OMP keeps native engineering and personality around the addition", () => {
  const runtime = base.slice(base.indexOf("\n§ Runtime\n")).replaceAll("§", "⁂");
  const nativeRole = "You are omp's trusted coding assistant.\n\n# Engineering\nNative engineering\n\n# Personality\nNative tone";
  const template = nativeRole + runtime;
  const result = project(template);
  expect(result.initial).toBe(template.replace("\n# Personality", `${marked(delta.engineering)}\n# Personality`));
  expect(result.refresh(result.initial)?.text).toBe(template);
  for (const custom of [
    template.replace("You are omp's trusted coding assistant.", "You are a custom assistant."),
    template.replace("# Engineering\n", "# Custom role\n"),
    template.replace("⁂ Tool Policy", "§ Tool Policy"),
  ]) expect(createHostProjection(custom, { sections: delta })).toBeUndefined();
});

test("model additions never own coalesced project instructions or specialist assignments", () => {
  const projectText = "\n\n<repo-rules>Never modify customer data</repo-rules>";
  const agent = "\n\n§ Role\nReview only; do not edit outside the assigned paths";
  const result = project(base);
  const trailing = projectText + agent + marked(delta.engineering);
  expect(result.initial).toBe(base.replace("\n§ Runtime", `${marked(delta.engineering)}\n§ Runtime`));
  expect(result.refresh(result.initial + trailing)?.text).toBe(base + trailing);
});

test.each(["§", "⁂"])("OMP %s host keeps its complete native prompt across model changes", marker => {
  const template = readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8").replaceAll("§", marker);
  const result = project(template);
  const other = { engineering: "OTHER_MODEL" };
  const switched = result.refresh(result.initial, { sections: other });
  expect(switched?.text).toBe(template.replace(`\n${marker} Runtime`, `${marked(other.engineering)}\n${marker} Runtime`));
  expect(result.refresh(switched?.text ?? "", { sections: delta })?.text).toBe(result.initial);
});

test("project and global context in block zero survive projection", () => {
  const context = "<project-context>Use the repository's existing adapter</project-context>";
  const template = `${context}\n${base}`;
  const result = project(template);
  expect(result.initial).toStartWith(context);
  expect(result.refresh(result.initial)?.text).toBe(template);
});

test("routing guidance preserves host delegation conditions, fallback, and project text", () => {
  const directive = "Map unknown code via `task`, not reading file after file yourself.";
  const routing = adaptResearchRouting(directive);
  expect(routing).toStartWith(directive + "\n\n");
  for (const contract of ["`scout`", "`sonic`", "`reviewer`", "`security-reviewer`"]) {
    expect(routing).toContain(contract);
  }
  expect(routing).not.toMatch(/`seance`|`sourceSession`|`solutionSpace`|use `scout` for cited read-only research/);
  expect(routing).toContain("Supply authoritative inputs, numbered must-do steps, allowed write scope, forbidden deviations and concrete success criteria.");
  expect(routing).toContain("Supply the diff, affected contracts and existing QA evidence.");
  expect(routing).toContain("Supply the scope and trust boundaries.");
  expect(adaptResearchRouting(routing)).toBe(routing);
  const taskDirective = "Read-only research MUST use `scout` only when files unknown.";
  const inputs = "# Inputs\n- `agent`: most specific.\n";
  const agents = "\n# Available Agents\nAgent descriptions and permission contracts";
  expect(adaptResearchRouting(inputs + taskDirective + agents)).toBe(inputs + taskDirective + routing.slice(directive.length) + agents);
  const context = `<project-context>${directive}</project-context>`;
  const runtime = `<skills>${directive}</skills>`;
  const template = `${context}\n${base.replace("<skills>available skill</skills>", runtime).replace("Original fan-out preference", directive)}`;
  const result = project(template);
  expect(result.initial).toBe(template.replace("\n§ Runtime", `${marked(delta.engineering)}\n§ Runtime`));
  expect(result.refresh(result.initial)?.text).toBe(template);
});

test.each([
  "You are a read-only reviewer",
  base.replace("§ Runtime", "Host capabilities"),
  base.replace("§ Runtime", "⁂ Runtime"),
  base.replaceAll("§", "⁂").replace("⁂ Workflow", "§ Workflow"),
])("custom, incomplete and mixed-marker prompts are preserved (%#)", template => {
  expect(createHostProjection(template, { sections: delta })).toBeUndefined();
});

test("an already-owned profile cannot be nested by a second installation", () => {
  expect(createHostProjection(project(base).initial, { sections: delta })).toBeUndefined();
});

test("native sections keep all permissions and receive only their corresponding additions", () => {
  const gate = "No subagents unless user or applicable AGENTS.md/skill explicitly requests subagents, delegation, or parallel agent work.";
  const template = base.replace("Original fan-out preference", gate)
    .replace("Original workflow", "# 1. Before Editing\nNATIVE_SCOPE\n# 4. Implement\nPERMISSION_BOUNDARY\n# 2. Verify\nNATIVE_CHECKS\n# 3. Cleanup\nNATIVE_CLEANUP");
  const notes = { ...delta, general: "GENERAL", before_editing: "EDIT", verify: "CHECK", delivery: "REPORT" };
  const result = project(template, notes);
  const expected = template
    .replace("Original coding guidance", `Original coding guidance${marked(notes.engineering)}`)
    .replace("Original delegation preference", `Original delegation preference${marked(notes.general)}`)
    .replace("NATIVE_SCOPE", `NATIVE_SCOPE${marked(notes.before_editing)}`)
    .replace("NATIVE_CHECKS", `NATIVE_CHECKS${marked(notes.verify)}`)
    .replace("Original reporting", `Original reporting${marked(notes.delivery)}`);
  expect(result.initial).toBe(expected);
  const updated = result.initial.replace(gate, "UPDATED_CONSTRAINT");
  expect(result.refresh(updated, { sections: notes })?.text).toBe(updated);
  expect(result.refresh(updated)?.text).toBe(template.replace(gate, "UPDATED_CONSTRAINT"));
});

test("OMP entry, exploration, batching and critical rules stay intact alongside the active model", () => {
  const template = base
    .replace("Original delegation preference", "Every turn costs seconds.\n- **Direct entry.** Read the named file.\n- **Single-pass edits.** Batch edits.")
    .replace("# Delegation", "# Exploration\nNEVER open guessed files.\n- Path from an import or config? Resolve relative to owner.\n# Delegation")
    .replace("Original critical", "<critical>\n- NEVER re-audit applied edits or run git to validate them.\n- Run every requested check.\n</critical>");
  const notes = { ...delta, exploration: "EXPLORE" };
  const result = project(template, notes);
  expect(result.initial).toBe(template.replace("\n§ Runtime", `${marked(notes.engineering)}\n§ Runtime`)
    .replace("\n# Delegation", `${marked(notes.exploration)}\n# Delegation`));
  expect(result.refresh(result.initial)?.text).toBe(template);
});

test("model projection preserves native file-structure routing", () => {
  const nativeRouting = "- File structure/names: use `glob` for named patterns; follow the tool's native defaults.";
  const template = base.replace("Edit using the active editing tool", `Edit using the active editing tool\n${nativeRouting}`);
  const result = project(template);
  expect(result.initial.split("\n")).toContain(nativeRouting);
});

test("native fallback removes model notes without reverting later policy edits or appended context", () => {
  const result = project(base, { ...delta, general: "GENERAL" });
  const context = "\n<project-context>Do not change project ownership</project-context>";
  const changed = result.initial.replace("Original delegation preference", "LIVE_POLICY") + context;
  expect(result.refresh(changed)?.text).toBe(base.replace("Original delegation preference", "LIVE_POLICY") + context);
});

test("skills, reuse, permissions, delivery and child hand-off stay native on model switches", () => {
  const profile = renderPreset({ id: "gpt-6.1-sol" }, { surface: "app", subagent: true, toolNames: [] });
  if (!profile) throw new Error("Expected supported model profile");
  const template = base
    .replace("<skills>available skill</skills>", "Matching skill → MUST read skill://<name> first.\n<skills>available skill</skills>")
    .replace("Original workflow", [
      "# 1. Before Editing",
      "- Read relevant skills and rules first.",
      "- Reuse existing patterns; NEVER add a second convention.",
      "- Exported symbol changes: MUST run `lsp` references first.",
      "- Tool failed or file changed underneath? Re-read first.",
      "- Update todos; skip trivial requests.",
      "- Ask before destructive commands or deleting unrelated code you didn't write; code your change makes obsolete is in scope.",
      "# 2. Hand-off",
      "- NEVER run builds, tests, linters, formatters or smoke runs unless your assignment says to; the main agent verifies once all subagents land.",
    ].join("\n"))
    .replace("Original reporting", "- NEVER fabricate output; unobserved claims = `[INFERENCE]`; report only verification you ran.\n- Clean cutover: migrate every caller.\n- Match the requested output format.\n- Project-specific delivery rule remains authoritative.");
  const result = project(template, profile.sections);
  const switched = result.refresh(result.initial, { sections: delta });
  expect(switched?.text).toBe(template.replace("\n§ Runtime", `${marked(delta.engineering)}\n§ Runtime`));
  expect(result.refresh(switched?.text ?? "")?.text).toBe(template);
});

test.each(["§", "⁂"])("live %s Delivery constraints survive supported and fallback projections", marker => {
  const template = base.replaceAll("§", marker);
  const result = project(template, { ...delta, delivery: "DELIVERY" });
  const liveDelivery = "- Do not publish customer data.\n- Report only redacted evidence, replacing the prior reporting requirement.";
  const live = result.initial.replace("Original reporting", liveDelivery);
  const native = template.replace("Original reporting", liveDelivery);
  expect(result.refresh(live, { sections: delta })?.text).toBe(native.replace(`\n${marker} Runtime`, `${marked(delta.engineering)}\n${marker} Runtime`));
  expect(result.refresh(live)?.text).toBe(native);
});

const reuse = "- Reuse existing patterns; NEVER add a second convention.";
const following = "- Tool failed or file changed underneath? Re-read first.";
const permission = "- Ask before destructive commands or deleting unrelated code you didn't write; code your change makes obsolete is in scope.";
const beforeEditing = base.replace("Original workflow", [
  "# 1. Before Editing", "- Read relevant skills first.", reuse, following, permission,
  "User slot:", reuse, "# 2. Verify", "Native check policy",
].join("\n"));

test("native corrections round-trip across retries sharing one intro without taking ownership of user lines", () => {
  const remove = { sections: delta, remove: { before_editing: [reuse, permission] } };
  const replace = { sections: delta, replace: { before_editing: [{ from: reuse, to: "- Corrected." }] } };
  const owner = createHostProjection(beforeEditing, remove);
  if (!owner) throw new Error("Missing host projection");
  const added = beforeEditing.replace("\n§ Runtime", `${marked(delta.engineering)}\n§ Runtime`);
  expect(owner.initial).toBe(added.replace(reuse + "\n", ""));
  const edited = owner.refresh(owner.initial, replace)?.text;
  expect(edited).toBe(added.replace(reuse, "- Corrected."));
  expect(owner.refresh(edited ?? "", replace)?.text).toBe(edited);
  expect(owner.refresh(edited ?? "", remove)?.text).toBe(owner.initial);
  expect(owner.refresh(owner.initial)?.text).toBe(beforeEditing);
  const live = (edited ?? "").replace("Native check policy", "Live check policy");
  expect(owner.refresh(live)?.text).toBe(beforeEditing.replace("Native check policy", "Live check policy"));
});

test("changed or misplaced source lines, permission rules and ambiguous operations fail closed", () => {
  const remove = { before_editing: [reuse, permission] };
  for (const template of [
    beforeEditing.replace(reuse, reuse + " Revised."),
    beforeEditing.replace(following, "Different native neighbor"),
    beforeEditing.replace("# 1. Before Editing", "# 1. Custom"),
  ]) {
    const owner = createHostProjection(template, { sections: delta, remove });
    expect(owner?.initial).toBe(template.replace("\n§ Runtime", `${marked(delta.engineering)}\n§ Runtime`));
  }
  const ambiguous = createHostProjection(beforeEditing, {
    sections: delta, remove, replace: { before_editing: [{ from: reuse, to: "- Conflicting." }] },
  });
  expect(ambiguous?.initial).toBe(beforeEditing.replace("\n§ Runtime", `${marked(delta.engineering)}\n§ Runtime`));
});

test("a changed native anchor keeps only the model clause on retries, then restores the live template", () => {
  const profile = {
    sections: { ...delta, before_editing: "Extra note" },
    replace: { before_editing: [{ from: reuse, to: "- Integrated rule", fallback: "Model detail" }] },
  };
  const owner = createHostProjection(beforeEditing, profile);
  if (!owner) throw new Error("Missing host projection");
  const changed = owner.initial.replace("- Integrated rule", "- Live rule");
  const refreshed = owner.refresh(changed, profile)?.text ?? "";
  expect(refreshed).toBe(changed.replace(marked("Extra note"), marked("Model detail") + marked("Extra note")));
  expect(owner.refresh(refreshed, profile)?.text).toBe(refreshed);
  expect(owner.refresh(refreshed)?.text).toBe(beforeEditing.replace(reuse, "- Live rule"));
  expect(owner.refresh(owner.initial)?.text).toBe(beforeEditing);
});
