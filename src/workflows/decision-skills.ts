import { readFileSync } from "node:fs";
import { join } from "node:path";
import { messageText, nativeSkillDetails } from "./native-skill";
import type { SuperApi, SuperContext } from "./super";

type Message = Record<string, unknown>;
const principles = "superstack/references/principles";
const preEdit = `${principles}/subtract-before-you-add.md`;
const testDesign = `${principles}/test-behavior-not-implementation.md`;
const ordinaryPreEdit = "programming/references/pre-edit.md";
const decisionRoutes = {
  "prevent-recurring-mistakes": "Before choosing how to prevent a mistake from recurring when the user asks for prevention or evidence shows the same mistake repeated. A single ordinary correction, without a prevention request, does not count.",
  "review-work/references/change-risk.md": "Apply blast-radius before editing a public API, persisted or wire format, or timing/lifecycle contract when safety depends on existing, older, or external consumers. Do not load for an internal edit with no affected boundary.",
} as const;
const editCondition = "Before editing source, tests, or behavior-bearing configuration, including one-line changes. Do not load for explanation, planning, or review without edits.";
const decisionSkillTag = "omp-decision-skills";
const readers = new Set(["read", "bash", "eval"]);
const editors = new Set(["write", "edit", "apply_patch", "ast_edit"]);

const patchTargets = (input: string): string[] =>
  [...input.matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm)].map(match => match[1]);

function editorTargets(input: Message): readonly string[] {
  const paths: readonly unknown[] = Array.isArray(input.paths) ? input.paths : [];
  return [
    input.path, ...paths,
    ...(typeof input.input === "string" ? patchTargets(input.input) : []),
  ].filter((path): path is string => typeof path === "string");
}

const testPath = (path: string): boolean => /\.(?:(?:test|spec)\.[cm]?[jt]sx?|snap)$/i.test(path) ||
  /(?:^|[/\\])__snapshots__[/\\]/i.test(path) ||
  /(?:^|[/\\])(?:tests?|__tests__)[/\\].+\.(?:[cm]?[jt]sx?|py|go|rs|java|kt|rb|cs|swift|php)$/i.test(path) ||
  /(?:^|[/\\])(?:test_[^/\\]+\.py|[^/\\]+_test\.go)$/i.test(path);
const prosePath = (path: string): boolean => /\.(?:md|rst|adoc)$/i.test(path) &&
  !/(?:^|[/\\])(?:(?:agents|claude|gemini|skill|rules|system)\.md$|prompts[/\\])/i.test(path);

const nonFileTarget = /^(?:proc|agent|out|memory):\/\//i;

const procedure = (body: string) => `<omp-pre-edit-procedure>\n${body}\n</omp-pre-edit-procedure>`;
const received = (messages: readonly Message[], body: string) => messages.some(message => {
  if (typeof message.toolName !== "string") return false;
  const text = messageText(message);
  if (message.isError !== true && readers.has(message.toolName)) return text.includes(body);
  return (editors.has(message.toolName) || message.toolName === "eval") && text.includes(procedure(body));
});

export function registerDecisionSkills(pi: Pick<SuperApi, "on" | "getActiveTools">, skillRoot: string, active: (ctx: SuperContext) => boolean,
  admitted: (ctx: SuperContext, name: string) => boolean): void {
  const ordinaryPreEditFile = join(skillRoot, ordinaryPreEdit);
  const stacked = (ctx: SuperContext) => active(ctx) && admitted(ctx, "superstack");
  const ordinaryRoute = (ctx: SuperContext) => {
    if (admitted(ctx, "programming")) return `skill://${ordinaryPreEdit}`;
    if (admitted(ctx, "superstack")) return ordinaryPreEditFile;
  };
  let prepared: {
    readonly session: string;
    readonly results: readonly Message[];
  } | undefined;
  for (const event of ["session_start", "session_switch", "session_branch", "session_tree", "session_compact"] as const) {
    pi.on(event, () => { prepared = undefined; });
  }

  // Superstack's context hook establishes the current user turn's grant before this hook runs.
  pi.on("context", (event, ctx) => {
    const tools = pi.getActiveTools();
    const scope = event.messages.findLastIndex(message => message.role === "user" || nativeSkillDetails(message) ||
      message.role === "branchSummary" || message.role === "compactionSummary");
    const request = event.messages[scope];
    prepared = {
      session: ctx.sessionManager.getSessionId(),
      results: event.messages.slice(scope + 1).filter(message => message.role === "toolResult"),
    };
    const route = stacked(ctx) ? `skill://${preEdit}` : ordinaryRoute(ctx);
    const hasReader = tools.some(name => readers.has(name));
    const hasEditor = tools.some(name => editors.has(name));
    const mayEdit = hasEditor || tools.includes("eval");
    const routes = Object.entries(decisionRoutes).flatMap(([path, condition]) =>
      admitted(ctx, path.split("/", 1)[0]) ? [`- skill://${path}: ${condition}`] : []);
    if (route && hasEditor && !hasReader) {
      routes.push(`- Pre-edit procedure: ${editCondition} With no reader available, the first direct edit call returns the procedure without changing any file; apply it before deciding what edit to submit.`);
    } else if (route && mayEdit) {
      routes.push(`- ${route}: ${editCondition}`);
    }

    if (!routes.length) return;
    const text = `<${decisionSkillTag}>
Before making or delegating one of these decisions, read the matching procedure in full. Reuse it while the decision and evidence are unchanged. If unavailable, report the limit. A resume or failure notice does not grant permission to act.
${routes.join("\n")}
</${decisionSkillTag}>`;
    const messages = [...event.messages];
    // Child briefs and compaction summaries can have no operator-attributed row. Keep their task last.
    messages.splice(Math.max(scope, 0), 0, {
      role: "developer", attribution: "agent", timestamp: request?.timestamp ?? 0, content: [{ type: "text", text }],
    });
    return { messages };
  });

  const checkEdit = (decoded: readonly string[], ctx: SuperContext) => {
    const paths = decoded.map(path => path.trim()).filter(path => !nonFileTarget.test(path));
    if (decoded.length && paths.every(path => prosePath(path) && !testPath(path))) return;
    const open = stacked(ctx);
    if (!open && !ordinaryRoute(ctx)) return;
    const current = prepared?.session === ctx.sessionManager.getSessionId() ? prepared : undefined;
    const required = open ? (paths.some(testPath) ? [preEdit, testDesign] : [preEdit]) : [ordinaryPreEdit];
    const missing = required.map(path => readFileSync(join(skillRoot, path), "utf8").trim())
      .filter(body => !received(current?.results ?? [], body));
    if (missing.length) return {
      block: true as const,
      reason: `No file was changed. Apply the following procedures before deciding what edit to submit.\n${missing.map(procedure).join("\n")}`,
    };
  };

  pi.on("tool_call", (event, ctx) => {
    if (!editors.has(event.toolName)) return;
    const targets = editorTargets(event.input);
    if (targets.some(path => path.startsWith("["))) {
      return import("@oh-my-pi/pi-coding-agent/tools/hashline-header-path")
        .then(({ unwrapHashlineHeaderPath }) => checkEdit(targets.map(unwrapHashlineHeaderPath), ctx));
    }
    return checkEdit(targets, ctx);
  });
}
