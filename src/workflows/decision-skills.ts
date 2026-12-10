import { readFileSync } from "node:fs";
import { join } from "node:path";
import { selectDecisionPrinciples } from "./decision-principles";
import type { PrincipleId } from "./decision-principles";
import { messageText, nativeSkillDetails, nativeSkillInvocation, sameSkillPath } from "./native-skill";
import { latestTodoSnapshot, todoResult } from "./native-todo";
import { classifyRequest } from "./request-intent";
import { superRequest } from "./super";
import type { SuperApi, SuperContext } from "./super";

type Message = Record<string, unknown>;
const principles = "superstack/references/principles";
const preEdit = "subtract-before-you-add" satisfies PrincipleId;
const testDesign = "test-behavior-not-implementation" satisfies PrincipleId;
const ordinaryPreEdit = "programming/references/pre-edit.md";
const decisionRoutes = {
  "correct": "Before choosing how to prevent a mistake from recurring when the user asks for prevention or evidence shows the same mistake repeated. A single ordinary correction, without a prevention request, does not count.",
  "review-work/references/change-risk.md": "Apply blast-radius before editing a public API, persisted or wire format, or timing/lifecycle contract when safety depends on existing, older, or external consumers. Do not load for an internal edit with no affected boundary.",
} as const;
const editCondition = "Before editing source, tests, or behavior-bearing configuration, including one-line changes. Do not load for explanation, planning, or review without edits.";
const decisionSkillTag = "omp-decision-skills";
const readers = new Set(["read", "bash", "eval"]);
const editors = new Set(["write", "edit", "apply_patch", "ast_edit"]);
const contextPressureChars = 32_000;

function userRequest(message: Message): boolean {
  return (message.role === "user" && message.attribution !== "agent" && message.synthetic !== true) ||
    nativeSkillDetails(message) !== undefined;
}

function activeCheckpoint(ctx: SuperContext, results: readonly Message[], resume: boolean): string | undefined {
  const tasks = latestTodoSnapshot(ctx.sessionManager.getBranch(), resume) ??
    results.map(todoResult).findLast(snapshot => snapshot !== undefined);
  const content = tasks?.find(task => task.status === "in_progress")?.content;
  return typeof content === "string" ? content : undefined;
}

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

const historyBoundary = (message: Message): boolean =>
  message.role === "branchSummary" || message.role === "compactionSummary";

const procedure = (body: string) => `<omp-pre-edit-procedure>\n${body}\n</omp-pre-edit-procedure>`;
const received = (messages: readonly Message[], body: string) => messages.some(message => {
  if (message.role !== "toolResult" || typeof message.toolName !== "string") return false;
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
  const readPrinciple = (id: PrincipleId) => readFileSync(join(skillRoot, principles, `${id}.md`), "utf8").trim();
  const readOrdinary = () => readFileSync(ordinaryPreEditFile, "utf8").trim();
  let prepared: {
    readonly session: string;
    readonly principles: ReadonlySet<PrincipleId>;
    readonly results: readonly Message[];
    readonly ordinary: boolean;
  } | undefined;
  for (const event of ["session_start", "session_switch", "session_branch", "session_tree", "session_compact"] as const) {
    pi.on(event, () => { prepared = undefined; });
  }

  // Superstack's context hook establishes the current user turn's grant before this hook runs.
  pi.on("context", (event, ctx) => {
    const tools = pi.getActiveTools();
    const scope = event.messages.findLastIndex(message => userRequest(message) || message.role === "user" || historyBoundary(message));
    const request = event.messages[scope];
    const results = event.messages.slice(scope + 1).filter(message => message.role === "toolResult");
    const open = stacked(ctx);
    const route = open ? undefined : ordinaryRoute(ctx);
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

    const selected = new Set<PrincipleId>();
    const bodies: string[] = [];
    const lateBodies: string[] = [];
    let insertion = Math.max(scope, 0);
    if (open && request && userRequest(request)) {
      // OMP can submit several user messages before the next assistant decision.
      // A trailing constraint is part of that request, not a replacement task.
      const batchStart = event.messages.slice(0, scope).findLastIndex(message => historyBoundary(message) ||
        message.role === "assistant" || message.role === "toolResult" || (message.role === "user" && !userRequest(message))) + 1;
      insertion = event.messages.findIndex((message, index) => index >= batchStart && userRequest(message));
      const batch = event.messages.slice(insertion, scope + 1).filter(userRequest);
      const previous = event.messages.slice(0, insertion);
      const priorRequest = previous.findLast(message => userRequest(message) || message.role === "user" || historyBoundary(message));
      const neighbor = previous.findLast(message => message.role === "assistant" || message.role === "user" ||
        message.role === "custom" || historyBoundary(message));
      const proposal = neighbor?.role === "assistant" && neighbor.stopReason === "stop" ? messageText(neighbor) : undefined;
      const requests = batch.map(message => {
        const raw = messageText(message);
        const details = nativeSkillDetails(message);
        const parsed = superRequest(raw);
        const native = nativeSkillInvocation(raw);
        const name = details?.name ?? parsed.workflow;
        const path = details?.path ?? (native && join(native.directory, "SKILL.md"));
        const workflow = name && admitted(ctx, name) && (!path || sameSkillPath(path, join(skillRoot, name, "SKILL.md"))) ? name : undefined;
        return classifyRequest({ ...parsed, workflow, literalTask: workflow || !details ? parsed.literalTask : undefined });
      });
      const latest = requests.at(-1);
      const supersedes = latest && (latest.literal || latest.scope === "restricted" || latest.scope === "resume" || latest.scope === "status");
      const recentResults = results.slice(-8);
      const contextPressure = recentResults.reduce((chars, message) => chars + messageText(message).length, 0) >= contextPressureChars;
      for (const [id, timing] of selectDecisionPrinciples({
        requests: supersedes ? [latest] : requests.filter(input => !input.literal),
        proposal,
        previousRequest: priorRequest && userRequest(priorRequest) ? messageText(priorRequest) : undefined,
        checkpoint: activeCheckpoint(ctx, results, latest?.scope === "resume"),
        contextPressure,
      })) {
        selected.add(id);
        const body = readPrinciple(id);
        if (received(results, body)) continue;
        const target = timing === "followup" && results.length ? lateBodies : bodies;
        target.push(`<omp-principle id="${id}">\n${body}\n</omp-principle>`);
      }
    }
    prepared = { session: ctx.sessionManager.getSessionId(), principles: selected, results,
      ordinary: Boolean(route && mayEdit && received(results, readOrdinary())) };
    if (!routes.length && !bodies.length && !open) return;
    const text = `<${decisionSkillTag}>
Check the matching trigger before the affected decision. Recheck after a failed check, correction, handoff, or new evidence. A resume or failure notice grants no permission to act.
Read the full matching procedure with a permitted reader before deciding, editing, or delegating the decision. A full procedure already delivered for this decision counts; a catalog entry or summary does not. Reuse it while the decision and evidence remain the same. If the procedure is unavailable, report the limit before acting on that choice.
${[...routes, ...bodies].join("\n")}
</${decisionSkillTag}>`;
    const messages = [...event.messages];
    const latest = results.at(-1);
    if (latest && lateBodies.length) {
      // Stateful providers can send only pending tool results on resume. Keep
      // guidance triggered by a result on that wire path, without restarting it.
      const index = messages.lastIndexOf(latest);
      const content: readonly unknown[] = Array.isArray(latest.content) ? latest.content
        : [{ type: "text", text: messageText(latest) }];
      messages[index] = { ...latest, content: [...content, { type: "text", text: `\n\n${lateBodies.join("\n")}` }] };
    }
    // Child briefs and compaction summaries can have no operator-attributed row. Keep their task last.
    messages.splice(insertion, 0, {
      role: "developer", attribution: "agent", timestamp: request?.timestamp ?? 0, content: [{ type: "text", text }],
    });
    return { messages };
  });

  const checkEdit = (decoded: readonly string[], ctx: SuperContext) => {
    const paths = decoded.map(path => path.trim()).filter(path => !nonFileTarget.test(path));
    if (decoded.length && paths.every(path => prosePath(path) && !testPath(path))) return;
    const open = stacked(ctx);
    const route = open ? undefined : ordinaryRoute(ctx);
    if (!open && !route) return;
    const current = prepared?.session === ctx.sessionManager.getSessionId() ? prepared : undefined;
    const missing: string[] = [];
    if (open) {
      const required: readonly PrincipleId[] = paths.some(testPath) ? [preEdit, testDesign] : [preEdit];
      for (const id of required) {
        if (current?.principles.has(id)) continue;
        const body = readPrinciple(id);
        if (!received(current?.results ?? [], body)) missing.push(body);
      }
    } else if (!current?.ordinary) {
      missing.push(readOrdinary());
    }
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
