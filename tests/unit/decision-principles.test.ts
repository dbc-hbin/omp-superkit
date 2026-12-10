import { expect, test } from "bun:test";
import { selectDecisionPrinciples as select } from "../../src/workflows/decision-principles";
import { classifyRequest } from "../../src/workflows/request-intent";
import { superRequest } from "../../src/workflows/super";

type Signals = Omit<Parameters<typeof select>[0], "requests"> & {
  readonly prompt: string;
  readonly workflow?: string | null;
};
function selectDecisionPrinciples({ prompt, workflow, ...evidence }: Signals) {
  const input = superRequest(prompt);
  return [...select({ ...evidence, requests: [
    classifyRequest(workflow === undefined ? input : { ...input, workflow: workflow ?? undefined }),
  ] }).keys()];
}
type RouteExample = readonly [slug: ReturnType<typeof selectDecisionPrinciples>[number], selected: Signals, withheld: Signals];

const routeExamples: readonly RouteExample[] = [
  ["exhaust-the-design-space",
    { prompt: "Design a new offline sync protocol. Compare several fundamentally different designs before choosing one." },
    { prompt: "Explain the existing offline sync protocol; do not propose alternatives." }],
  ["experience-first",
    { prompt: "Design the checkout user experience around the shopper's task, even if the easiest implementation would add a step." },
    { prompt: "Explain how the checkout renderer constructs its existing view from state." }],
  ["redesign-from-first-principles",
    { prompt: "Redesign the scheduler from first principles. The single-tenant assumption no longer holds with the new multi-tenant requirement." },
    { prompt: "Make a one-line internal scheduler bug fix. Its single-tenant invariant is unchanged." }],
  ["prefer-smallest-complete-change",
    { prompt: "Fix the parser with the smallest complete change. Keep the scope to the parser and do not add another abstraction." },
    { prompt: "Explain the scope of the current parser; do not change it." }],
  ["use-reversible-defaults",
    { prompt: "Choose a reversible default for the preview sort order and proceed without asking me." },
    { prompt: "Do not choose a default recipient for this irreversible transfer; ask me to confirm the exact recipient." }],
  ["sequence-verifiable-units",
    { prompt: "Plan this migration as independently verifiable steps. Order the units by their dependencies and define the check for each." },
    { prompt: "Describe the two existing migration steps and what their checks do. Do not plan any new work." }],
  ["converge-on-verified-target",
    { prompt: "Plan the migration to the new cache as a verified end state. Completion means the actual consumer no longer reaches the legacy cache." },
    { prompt: "Summarize the existing migration checklist for the weekly status report." }],
  ["validate-system-boundaries",
    { prompt: "Design validation at the system boundary where untrusted webhook JSON enters the server." },
    { prompt: "Simplify the internal formatter for an already-validated webhook record; the ingress contract is unchanged." }],
  ["design-core-structure-first",
    { prompt: "Design the core data structures and state ownership before implementing the inventory feature or choosing its handlers." },
    { prompt: "Show where the current inventory data structure is declared; do not design a replacement." }],
  ["model-the-domain",
    { prompt: "Model invoice states and their domain transitions: issued invoices may be paid or voided, and a void invoice cannot become paid." },
    { prompt: "Reformat the invoice state label without changing its model or transitions." }],
  ["type-system-discipline",
    { prompt: "Change the TypeScript discriminated union so invalid invoice states are unrepresentable at compile time." },
    { prompt: "Explain what the existing TypeScript discriminated union represents; do not change it." }],
  ["minimize-reader-load",
    { prompt: "Refactor this function to reduce reader load: flatten the nested branches and remove unnecessary indirection without changing behavior." },
    { prompt: "Document the existing nested control flow; no refactor is requested." }],
  ["migrate-callers-then-delete-legacy-apis",
    { prompt: "Replace the legacy internal API, migrate every caller to the new API, then delete the old API." },
    { prompt: "List the callers of the legacy internal API; do not migrate them or delete the API." }],
  ["fix-root-causes",
    { prompt: "Debug the parser crash. Trace the triggering input to the root cause before choosing a fix instead of masking the symptom." },
    { prompt: "Translate the parser's existing error message into Korean; preserve its meaning." }],
  ["attack-the-premise",
    { prompt: "Two distinct fixes failed the same parser test: escaping the token and changing the delimiter. Both assumed the same premise: the lexer receives raw input. Choose the next fix." },
    { prompt: "The same parser test failed twice when we reran it without changing the code. Choose the next fix." }],
  ["enforce-recurring-rules",
    { prompt: "This same schema mistake keeps recurring. Add an automated check to prevent it from happening again." },
    { prompt: "Correct this one schema typo. No change to policy or enforcement is requested." }],
  ["build-rerunnable-tools",
    { prompt: "Build a rerunnable script to automate the same conversion we perform on hundreds of reports every week." },
    { prompt: "Convert this single report once by hand; we do not perform this conversion regularly." }],
  ["guard-the-context-window",
    { prompt: "Investigate this defect.", contextPressure: true },
    { prompt: "Investigate this defect." }],
  ["make-operations-idempotent",
    { prompt: "Design retry behavior for the import job that writes invoice rows. A retry after a partial write must not create duplicate invoices." },
    { prompt: "Design retry behavior for the import preview, a pure computation that never writes invoice rows." }],
  ["separate-before-serializing-shared-state",
    { prompt: "Two concurrent workers write to the same output file, ledger.json. Decide whether to assign ownership or add a lock." },
    { prompt: "Two concurrent workers write to independent output files, ledger-a.json and ledger-b.json. Decide how to assign their work." }],
  ["subtract-before-you-add",
    { prompt: "Fix src/parser.ts to reject empty input." },
    { prompt: "Read src/parser.ts and explain how it handles empty input. Do not edit it." }],
  ["test-behavior-not-implementation",
    { prompt: "Add a regression test that drives the public parser API and checks how it rejects empty input." },
    { prompt: "Run the existing regression test for empty input; do not change the test." }],
  ["justify-measurements",
    { prompt: "Audit the recorded latency benchmark. Check whether its workload, successful requests and baseline justify the reported speedup." },
    { prompt: "Explain what a latency benchmark is; there is no measurement to audit or run." }],
  ["verify-at-real-consumer",
    { prompt: "Verify the new route through the installed CLI, its real consumer, before declaring the change done." },
    { prompt: "List the installed CLI's documented routes. Do not run it or verify a change." }],
];

test.each(routeExamples)("%s routes the matching decision", (slug, selected) => {
  expect(selectDecisionPrinciples(selected)).toContain(slug);
});

test.each(routeExamples)("%s stays out of the nearest nonmatching decision", (slug, _selected, withheld) => {
  expect(selectDecisionPrinciples(withheld)).not.toContain(slug);
});

const editRequest = "Fix src/parser.ts to reject empty input.";

test.each([
  `Explain this example instruction: "${editRequest}"`,
  `Explain what this example requests:\n> ${editRequest}`,
  `Explain this example:\n\`\`\`text\n${editRequest}\n\`\`\``,
])("an example of an edit is not a current request to edit: %s", prompt => {
  expect(selectDecisionPrinciples({ prompt })).not.toContain("subtract-before-you-add");
});

test("a quoted example cannot hide a separate live edit instruction", () => {
  const prompt = `The example says "Fix src/other.ts". ${editRequest}`;
  expect(selectDecisionPrinciples({ prompt })).toContain("subtract-before-you-add");
});

const proposal = "I propose to add a regression test for empty input in tests/unit/parser.test.ts.";

test.each(["그대로 진행해.", "진행해."])("a terse Korean assent can refer to the current scoped proposal: %s", prompt => {
  const selected = selectDecisionPrinciples({ prompt, proposal });
  expect(selected).toContain("subtract-before-you-add");
  expect(selected).toContain("test-behavior-not-implementation");
});

test.each([
  "I haven't inspected the parser yet.",
  "I propose to read the parser and summarize what it does without editing files.",
])("terse assent does not establish implementation scope for %s", proposal => {
  const selected = selectDecisionPrinciples({ prompt: "그대로 진행해.", proposal });
  expect(selected).not.toContain("subtract-before-you-add");
});

test.each([
  "Status.",
  "Status only. What is done and what is pending? No edits.",
  "Pause.",
  "Please stop the work.",
])("%s does not resume an older task or its checkpoint", prompt => {
  const selected = selectDecisionPrinciples({
    prompt,
    proposal,
    previousRequest: editRequest,
    checkpoint: "Verify behavior through the installed CLI.",
  });
  expect(selected).not.toContain("subtract-before-you-add");
  expect(selected).not.toContain("test-behavior-not-implementation");
  expect(selected).not.toContain("verify-at-real-consumer");
});

test.each(["Continue.", "Resume.", "계속해", "Continue from the active checklist.", "Review the current checkpoint."])(
  "%s selects the active checkpoint instead of the earlier edit proposal",
  prompt => {
    const selected = selectDecisionPrinciples({
      prompt,
      proposal,
      previousRequest: editRequest,
      checkpoint: "Verify behavior through the installed CLI.",
    });
    expect(selected).toEqual(["verify-at-real-consumer"]);
  },
);

test("an active test checkpoint does not establish new edit defaults", () => {
  const selected = selectDecisionPrinciples({ prompt: "Continue.", checkpoint: "Add regression tests for the parser." });
  expect(selected).toEqual(["fix-root-causes", "test-behavior-not-implementation"]);
});

test("without a checkpoint, resumption does not select an earlier edit proposal", () => {
  expect(selectDecisionPrinciples({ prompt: "Continue.", proposal, previousRequest: editRequest })).toEqual([]);
});

test.each(["Status.", "Pause.", "Stop.", "진행해.", "Continue building the parser.", "Review the latest parser tests."])(
  "%s does not opt into reading a persisted checkpoint",
  prompt => { expect(classifyRequest(superRequest(prompt)).scope).not.toBe("resume"); },
);

test("a narrower current edit displaces the old API migration and test update", () => {
  const previousRequest = "Update the legacy internal API, migrate all callers, then delete the old entry point and add a regression test.";
  const selected = selectDecisionPrinciples({
    prompt: "Only change the help text in src/cli.ts. Leave the API and tests alone.",
    previousRequest,
  });
  expect(selected).toContain("subtract-before-you-add");
  expect(selected).toContain("prefer-smallest-complete-change");
  expect(selected).not.toContain("migrate-callers-then-delete-legacy-apis");
  expect(selected).not.toContain("test-behavior-not-implementation");
});

test("a request to produce a report is not a source edit", () => {
  const selected = selectDecisionPrinciples({ prompt: "Build a status report from the parser notes. The deliverable is a summary in chat." });
  expect(selected).not.toContain("subtract-before-you-add");
});

test("a negative instruction joined by a conjunction does not route an API migration", () => {
  expect(selectDecisionPrinciples({ prompt: "List the callers, but do not replace the legacy internal API." })).toEqual([]);
});

test("an explicit architecture workflow guides a design-only request without implying an edit", () => {
  const selected = selectDecisionPrinciples({ prompt: "/skill:design-code-architecture Plan the structure for the parser. No edits." });
  expect(selected).toContain("design-core-structure-first");
  expect(selected).not.toContain("subtract-before-you-add");
});

test.each([
  "어떻게 구현해 줘야 할지 설계만 해줘.",
  "어떻게 수정해?",
  "설계만 해줘. 테스트를 어떻게 추가할지도 설명해줘.",
  "Create a plan to add a cache and update its tests.",
  "Plan how to add tests and verify behavior.",
  "Design only: discuss adding tests and checking behavior.",
  "Design only: how should we add tests?",
  "Design only. Show how you would verify behavior through the CLI.",
])("planning hypothetical work does not route its execution guides: %s", prompt => {
  const selected = selectDecisionPrinciples({ prompt });
  expect(selected).not.toContain("subtract-before-you-add");
  expect(selected).not.toContain("test-behavior-not-implementation");
  expect(selected).not.toContain("verify-at-real-consumer");
});

test.each([
  "Design only: discuss adding tests and checking behavior. Verify the current behavior through the installed CLI.",
  "Design only: discuss adding tests, but verify the current behavior through the installed CLI.",
])("design-only work can include a separately requested live verification: %s", prompt => {
  const selected = selectDecisionPrinciples({ prompt });
  expect(selected).toEqual(["verify-at-real-consumer"]);
});

test.each([
  "캐시를 설계해 주고 바로 구현도 해줘.",
  "Create a design for login and implement it.",
  "Please write a Redis client.",
  "Can you write a parser?",
  "Could you write src/cache.ts?",
])("an actual source change routes the pre-edit principle: %s", prompt => {
  expect(selectDecisionPrinciples({ prompt })).toContain("subtract-before-you-add");
});

test("a colloquial Korean request to write tests routes the test guide", () => {
  const selected = selectDecisionPrinciples({ prompt: "테스트를 짜줘" });
  expect(selected).toContain("test-behavior-not-implementation");
  expect(selected).toContain("subtract-before-you-add");
});

test("read-only review of existing tests can route the test guide without pre-edit", () => {
  const selected = selectDecisionPrinciples({ prompt: "Review the existing parser tests for coverage. Do not edit them." });
  expect(selected).toContain("test-behavior-not-implementation");
  expect(selected).not.toContain("subtract-before-you-add");
  expect(selected).not.toContain("verify-at-real-consumer");
});

test("workflow attribution can override or suppress inference without discarding a real edit", () => {
  const prompt = "/skill:debugging Can you write a parser?";
  expect(selectDecisionPrinciples({ prompt })).toContain("fix-root-causes");
  const suppressed = selectDecisionPrinciples({ prompt, workflow: null });
  expect(suppressed).not.toContain("fix-root-causes");
  expect(suppressed).toContain("subtract-before-you-add");
  const attributed = selectDecisionPrinciples({ prompt, workflow: "design-code-architecture" });
  expect(attributed).toContain("design-core-structure-first");
  expect(attributed).not.toContain("fix-root-causes");
});

test("an active verification checkpoint can guide a current report without implying an edit", () => {
  const selected = selectDecisionPrinciples({
    prompt: "Review the parser results and summarize what remains.",
    checkpoint: "Verify behavior through the installed CLI.",
  });
  expect(selected).toContain("verify-at-real-consumer");
  expect(selected).not.toContain("subtract-before-you-add");
});

test("facts from a checkpoint cannot turn a current read-only retry into a state-changing retry", () => {
  const selected = selectDecisionPrinciples({
    prompt: "Design a retry for the read-only preview.",
    checkpoint: "The separate import job writes invoice rows.",
  });
  expect(selected).not.toContain("make-operations-idempotent");
});

test.each([
  "Two attempts failed the same parser test under the same premise. The second was only a rerun of the first with no code changes.",
  "Two different fixes both failed the same parser test. The first assumed a stale cache; the second assumed an invalid delimiter.",
  "The same premise motivated two different fixes, but one failed the parser check and the other failed an unrelated formatter check.",
])("does not infer a failed premise from %s", prompt => {
  const selected = selectDecisionPrinciples({ prompt });
  expect(selected).not.toContain("attack-the-premise");
});

test("a generic operation failure does not establish failed fixes or a replay decision", () => {
  const selected = selectDecisionPrinciples({ prompt: "The deployment failed again and the network was slow. Investigate what happened." });
  expect(selected).not.toContain("attack-the-premise");
  expect(selected).not.toContain("make-operations-idempotent");
});

test("retrying a preview fetch does not imply retrying unrelated database writes", () => {
  const selected = selectDecisionPrinciples({
    prompt: "Retry fetching the report preview. The separate invoice importer writes rows, but leave that job alone.",
  });
  expect(selected).not.toContain("make-operations-idempotent");
});

test("successive writers to the same target do not establish concurrent writes", () => {
  const selected = selectDecisionPrinciples({
    prompt: "Two workers write to the same output file, but the second starts only after the first has finished. Check whether this sequence is adequate.",
  });
  expect(selected).not.toContain("separate-before-serializing-shared-state");
});
