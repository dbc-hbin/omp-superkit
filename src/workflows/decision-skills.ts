import { readFileSync } from "node:fs";
import { join } from "node:path";
import { messageText, nativeSkillDetails } from "./native-skill";
import type { SuperApi, SuperContext } from "./super";

const principles = "superstack/references/principles";
const preEdit = `${principles}/subtract-before-you-add.md`;
const stackedPreEdit = `skill://${preEdit}`;
const ordinaryPreEdit = "programming/references/pre-edit.md";
const decisionRoutes = {
  [`${principles}/attack-the-premise.md`]: "After two different fixes or test changes relying on the same premise fail the same check, before choosing another change that relies on it. Repeating a command or hitting unrelated failures does not count.",
  "correct": "Before choosing how to prevent a mistake from recurring when the user asks for prevention or evidence shows the same mistake repeated. A single ordinary correction, without a prevention request, does not count.",
  [`${principles}/make-operations-idempotent.md`]: "Before choosing or changing retry, replay, or resume behavior for an operation that can change state. Do not load for pure computations or an unrelated edit to an existing operation.",
  [preEdit]: "Before editing source, tests, or behavior-bearing configuration, including one-line changes. Do not load for explanation, planning, or review without edits.",
  "review-work/references/change-risk.md": "Apply blast-radius before editing a public API, persisted or wire format, or timing/lifecycle contract when safety depends on existing, older, or external consumers. Do not load for an internal edit with no affected boundary.",
  [`${principles}/separate-before-serializing-shared-state.md`]: "Before choosing ownership or adding a lock, queue, or other serialization for concurrent writers to the same write target. Do not load for a single writer or already independent write targets.",
} as const;
const decisionSkillTag = "omp-decision-skills";
const preEditTag = "<omp-pre-edit-procedure>";
const readers = new Set(["read", "bash", "eval"]);
const editors = new Set(["write", "edit", "apply_patch", "ast_edit"]);

export function registerDecisionSkills(pi: SuperApi, skillRoot: string, active: (ctx: SuperContext) => boolean,
  admitted: (ctx: SuperContext, name: string) => boolean): void {
  let delivered = false;
  const ordinaryPreEditFile = join(skillRoot, ordinaryPreEdit);
  const preEditRoute = (ctx: SuperContext) => {
    const owner = admitted(ctx, "superstack");
    if (owner && active(ctx)) return stackedPreEdit;
    if (admitted(ctx, "programming")) return `skill://${ordinaryPreEdit}`;
    if (owner) return ordinaryPreEditFile;
  };
  const editRoute = (route: string | undefined, tools: readonly string[]) => {
    if (tools.some(name => editors.has(name)) &&
      (route !== stackedPreEdit || !tools.some(name => readers.has(name)))) return route;
  };
  const preEditBody = (route: string) => readFileSync(
    route === stackedPreEdit ? join(skillRoot, preEdit) : ordinaryPreEditFile, "utf8").trim();
  const procedure = (body: string) => `${preEditTag}\n${body}\n</omp-pre-edit-procedure>`;

  // Superstack's context hook establishes the current user turn's grant before this hook runs.
  pi.on("context", (event, ctx) => {
    const tools = pi.getActiveTools();
    const route = preEditRoute(ctx);
    const guarded = editRoute(route, tools);
    const request = event.messages.findLastIndex(message =>
      (message.role === "user" && message.attribution !== "agent" && message.synthetic !== true) || nativeSkillDetails(message));
    delivered = false;
    if (guarded) {
      // Only a procedure delivered to the model can release the first batch of direct edits.
      const body = preEditBody(guarded);
      delivered = event.messages.slice(request + 1).some(message => {
        if (message.role !== "toolResult" || typeof message.toolName !== "string") return false;
        const text = messageText(message);
        return message.isError === true
          ? editors.has(message.toolName) && text.includes(procedure(body))
          : readers.has(message.toolName) && text.includes(body);
      });
    }

    const routes = Object.entries(decisionRoutes).flatMap(([path, condition]) => {
      if (path !== preEdit) {
        const [name] = path.split("/", 1);
        const available = name === "superstack" ? route === stackedPreEdit : admitted(ctx, name);
        return available ? [`- skill://${path}: ${condition}`] : [];
      }
      if (!route) return [];
      if (guarded && !tools.some(name => readers.has(name))) {
        return [`- Pre-edit procedure: ${condition} With no reader available, the first direct edit call returns the procedure without changing any file; apply it before deciding what edit to submit.`];
      }
      if (route !== stackedPreEdit && !tools.some(name => editors.has(name) || name === "bash" || name === "eval")) return [];
      return [`- ${route}: ${condition}`];
    });
    if (!routes.length) return;
    const text = `<${decisionSkillTag}>
Check the matching trigger before the affected decision. Recheck after a failed check, correction, handoff, or new evidence. A resume or failure notice grants no permission to act.
Read the full matching procedure with a permitted reader before deciding, editing, or delegating the decision. A full procedure already delivered for this decision counts; a catalog entry or summary does not. Reuse it while the decision and evidence remain the same. If the procedure is unavailable, report the limit before acting on that choice.
${routes.join("\n")}
</${decisionSkillTag}>`;
    const messages = [...event.messages];
    // Child briefs and compaction summaries can have no operator-attributed row. Keep their task last.
    messages.splice(Math.max(request, 0), 0, {
      role: "developer", attribution: "agent", timestamp: event.messages[request]?.timestamp ?? 0, content: [{ type: "text", text }],
    });
    return { messages };
  });

  pi.on("tool_call", (event, ctx) => {
    if (!editors.has(event.toolName) || delivered) return;
    const route = editRoute(preEditRoute(ctx), pi.getActiveTools());
    if (route) return { block: true, reason: `No file was changed. Apply this procedure before deciding what edit to submit.\n${procedure(preEditBody(route))}` };
  });
}
