import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createHostProjection } from "../../src/request/host-guidance";
import { nativeLines } from "../../prompts/models/shared/native";
import { renderPreset, type HostPreset } from "../../src/request/presets";
import { nativePrompt } from "../fixtures/shipped-deltas";

const template = readFileSync(new URL("../fixtures/omp-system-prompt.md", import.meta.url), "utf8");
const delivery = [
  "- NEVER fabricate output; unobserved claims = `[INFERENCE]`; report only verification you ran.",
  "- Solve the real ask: no symptom fixes (suppressed errors, special-cased input), no defensive code for states that cannot occur (redundant validation, blanket retries, catch-alls).",
  "- Replacing or renaming existing code? Clean cutover: migrate every caller; remove obsolete code, comments, aliases, re-exports; no shims.",
  "- Done = every requested behavior, end to end. NEVER stubs, placeholders, mocks, no-ops, fake fallbacks, `TODO`s, \"follow-up\"/\"MVP\" deferrals, narrowed tests, or silently narrowed scope; shrink only with explicit user approval.",
  "- Blocked only when tools can't reach the info; a failed check is not a blocker. Finish reachable work, then state what's missing and what you tried. NEVER ask for info tools can find.",
  nativeLines.delivery,
].join("\n");
const base = template.replace(/<contract>[\s\S]*?<\/contract>/, delivery);
const engineeringBase = base.replace(
  "- Correctness, then six-month maintainability.\n- Unexpected repo changes are the user's; adapt.",
  `${nativeLines.engineering}\n- Consider performance, NEVER allocate or copy if not needed, do not compute if avoidable.`,
);
const runtime = "\n§ Runtime\n";
function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Expected a recognized native host or model");
  return value;
}
const preset = (id: string) => required(renderPreset({ id }, { surface: "app", toolNames: [] }));
const project = (base: string, model: HostPreset, tools?: string) => required(createHostProjection(base, model, tools));
const profile = (sections: HostPreset["sections"], to?: string, fallback?: string): HostPreset => ({
  sections,
  ...(to ? { replace: { delivery: [{ from: nativeLines.delivery, to, ...(fallback ? { fallback } : {}) }] } } : {}),
});
const bodies = (text: string) => [...text.matchAll(/<omp-model-preset>\n([\s\S]*?)\n<\/omp-model-preset>/g)].map(match => match[1] ?? "").sort();

test("an unrelated Engineering addition survives native and code-mode switches", () => {
  const note = "UNRELATED_ENGINEERING_NOTE";
  const withNote = (text: string) => text.replace(runtime, `\n${note}${runtime}`);
  const owner = project(engineeringBase, preset("deepseek-v4-flash"), "<omp-code-mode>\nalpha\n</omp-code-mode>");
  const b = profile({ engineering: "ENG_B", delivery: "DELTA_B" });
  const switched = required(owner.refresh(withNote(owner.initial), b, "<omp-code-mode>\nbeta\n</omp-code-mode>"));
  expect(nativePrompt(switched.text)).toBe(withNote(engineeringBase));
  expect(bodies(switched.text)).toEqual(["DELTA_B", "ENG_B"]);
  expect(switched.text).toContain("<omp-code-mode>\nbeta\n</omp-code-mode>");
  expect(switched.text).not.toContain("<omp-code-mode>\nalpha\n</omp-code-mode>");
  const plain = required(owner.refresh(switched.text));
  expect(plain.text).toBe(withNote(engineeringBase));
  expect(owner.refresh(plain.text, b)?.text).toBe(project(plain.text, b).initial);
});

test("GPT-6.1-sol restores native before_editing after the skill line changes", () => {
  const editBase = base.replace(
    "Read relevant skills and rules first.",
    `- Read relevant skills first.\n${nativeLines.before_editing}\n- Tool failed or file changed underneath? Re-read first.`,
  );
  const sol = preset("gpt-6.1-sol");
  const owner = project(editBase, sol);
  const to = required(sol.replace?.before_editing?.[0]?.to);
  expect(owner.initial).toContain(to);
  expect(owner.initial).not.toContain(nativeLines.before_editing);
  const live = owner.initial.replace("- Read relevant skills first.", "- Read relevant skills and rules first.");
  expect(owner.refresh(live, undefined)?.text).toBe(editBase.replace("- Read relevant skills first.", "- Read relevant skills and rules first."));
});

test("quoted standalone § Critical in runtime and user notes never accumulates tags", () => {
  const note = "\n§ Critical\nQuoted standalone heading.";
  const place = (text: string) => text
    .replace("\n§ Scratchpad\n", `\n${note}\n§ Scratchpad\n`)
    .replace("\n§ Tool Policy\n", `\n<user-note>${note}\n</user-note>\n§ Tool Policy\n`);
  const owner = project(place(base), profile({ engineering: "ENG_A", general: "GENERAL_A", delivery: "DEL_A" }));
  const b = profile({ engineering: "ENG_B", delivery: "DEL_B" });
  const first = required(owner.refresh(owner.initial, b));
  expect(first.text).toContain(note);
  expect(bodies(first.text)).toEqual(["DEL_B", "ENG_B"]);
  expect(owner.refresh(first.text, b)?.text).toBe(first.text);
  expect(owner.refresh(first.text, undefined)?.text).toBe(place(base));
});

const quotedContext = `\n\n<project-context>\n§ Delivery\n${delivery}\n\n§ Critical\n<critical>\nCoalesced quote.\n</critical>\n</project-context>`;
const missingDelivery = base.replace(/§ Delivery\n[\s\S]*?\n\n(?=§ Critical\n)/, "");
const renamedDelivery = base.replace("§ Delivery\n", "§ Response\n");
test.each([["missing", missingDelivery], ["renamed", renamedDelivery]])("coalesced context stays byte-identical when Delivery is %s", (_, host) => {
  const a = profile({ engineering: "ENG_A", delivery: "DEL_A", verify: "VERIFY_A" }, "- To A.", "FALLBACK_A");
  const b = profile({ engineering: "ENG_B", delivery: "DEL_B", verify: "VERIFY_B" }, "- To B.", "FALLBACK_B");
  const owner = project(host, a);
  const first = required(owner.refresh(owner.initial + quotedContext, b));
  expect(first.text).toBe(project(host, b).initial + quotedContext);
  expect(owner.refresh(first.text, b)?.text).toBe(first.text);
  expect(owner.refresh(first.text, undefined)?.text).toBe(host + quotedContext);
});

test("an incomplete quoted intro+Runtime prefix leaves the real host refreshable", () => {
  const owner = project(base, profile({ engineering: "ENG_A", delivery: "DEL_A" }, "- To A."), "<omp-code-mode>\nalpha\n</omp-code-mode>");
  const prefix = `Provider joined block\n\n${owner.initial.slice(0, owner.initial.indexOf(runtime) + runtime.length)}`;
  const b = profile({ engineering: "ENG_B", delivery: "DEL_B" }, "- To B.");
  const refreshed = required(owner.refresh(`${prefix}\n\n${owner.initial}`, b, "<omp-code-mode>\nbeta\n</omp-code-mode>"));
  expect(refreshed.text).toBe(`${prefix}\n\n${project(base, b, "<omp-code-mode>\nbeta\n</omp-code-mode>").initial}`);
  expect(refreshed.text.slice(0, refreshed.start)).toBe(`${prefix}\n\n`);
});

test("an already-reinstated Ergo delivery line is neither duplicated nor removed twice", () => {
  const ergo = preset("amazon-ergo");
  const owner = project(base, ergo);
  expect(owner.initial).not.toContain(nativeLines.delivery);
  const fifth = required(delivery.split("\n")[4]);
  const reinstated = owner.initial.replace(fifth, `${fifth}\n${nativeLines.delivery}`);
  expect(owner.refresh(reinstated, undefined)?.text).toBe(base);
  expect(owner.refresh(reinstated, ergo)?.text).toBe(owner.initial);
});

test("a quoted Delivery+Critical block before the real Delivery is never edited", () => {
  const quote = `§ Delivery\n${delivery}\n\n§ Critical\n<critical>\nQuoted closing example.\n</critical>`;
  const host = base.replace("\n§ Delivery\n", `\n${quote}\n\n§ Delivery\n`);
  const to = "- Real delivery only.";
  const owner = project(host, profile({ engineering: "ENG", delivery: "REAL_DELIVERY" }, to));
  expect(owner.initial).toContain(quote);
  const real = owner.initial.slice(owner.initial.lastIndexOf("\n§ Delivery\n"), owner.initial.lastIndexOf("\n§ Critical\n"));
  expect(real).toContain(to);
  expect(real).not.toContain(nativeLines.delivery);
  expect(owner.refresh(owner.initial, undefined)?.text).toBe(host);
});

test("appended literal <omp-model-preset> text is preserved byte-identically", () => {
  const owner = project(base, profile({ engineering: "ENG_A", delivery: "DEL_A" }));
  const literal = "\n\n<project-context>\nLiteral <omp-model-preset> stays.\n\n<omp-model-preset>\nDEL_A\n</omp-model-preset>\n</project-context>";
  const b = profile({ engineering: "ENG_B", delivery: "DEL_B" });
  const first = required(owner.refresh(owner.initial + literal, b));
  expect(first.text).toBe(project(base, b).initial + literal);
  expect(owner.refresh(first.text, undefined)?.text).toBe(base + literal);
});

test("a late retry after an intervening native fallback reprojects the current host", () => {
  const a = profile({ engineering: "ENG_A", delivery: "DEL_A" }, "- To A.", "FALLBACK_A");
  const b = profile({ engineering: "ENG_B", delivery: "DEL_B" }, "- To B.", "FALLBACK_B");
  const owner = project(base, a);
  const wireA = owner.initial;
  expect(owner.refresh(wireA, undefined)?.text).toBe(base);
  const late = required(owner.refresh(wireA, b));
  expect(late.text).toBe(project(base, b).initial);
  expect(owner.refresh(wireA, a)?.text).toBe(wireA);
  expect(owner.refresh(late.text, undefined)?.text).toBe(base);
});