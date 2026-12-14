import { join } from "node:path";
import type { SuperApi, SuperContext } from "./super";

const preEdit = "superstack/references/principles/subtract-before-you-add.md";
const ordinaryPreEdit = "programming/references/pre-edit.md";
const decisionRoutes = {
  "prevent-recurring-mistakes": "Before choosing how to prevent a mistake from recurring when the user asks for prevention or evidence shows the same mistake repeated. A single ordinary correction, without a prevention request, does not count.",
  "review-work/references/change-risk.md": "Apply blast-radius before editing a public API, persisted or wire format, or timing/lifecycle contract when safety depends on existing, older, or external consumers. Do not load for an internal edit with no affected boundary.",
} as const;
const editCondition = "Before editing source, tests, or behavior-bearing configuration, including one-line changes. Do not load for explanation, planning, or review without edits.";
const decisionSkillTag = "omp-decision-skills";
const readers = new Set(["read", "bash", "eval"]);
const editors = new Set(["write", "edit", "apply_patch", "ast_edit"]);

// OMP cuts native compaction at the common prefix of two context projections.
// Anchor guidance to the same head in both, never to a moving last user turn.
export function insertWorkflowGuidance(messages: Record<string, unknown>[], ctx: SuperContext, text: string): void {
  const head = messages[0];
  const payload = head?.providerPayload;
  let at = 0;
  // Plain summaries are user input (including for Devin's model router). Only
  // Anthropic replays a native block that must open its retained assistant turn.
  if (head?.role === "compactionSummary" && payload && typeof payload === "object" &&
    "type" in payload && payload.type === "anthropicCompaction" &&
    (!ctx.model?.provider || !("provider" in payload) || payload.provider === ctx.model.provider)) {
    at = 1;
    if (messages[at]?.role === "assistant") at++;
    while (messages[at]?.role === "toolResult") at++;
  }
  messages.splice(at, 0, {
    role: "developer", attribution: "agent", timestamp: head?.timestamp ?? 0, content: [{ type: "text", text }],
  });
}

export function registerDecisionSkills(pi: Pick<SuperApi, "on" | "getActiveTools">, skillRoot: string, active: (ctx: SuperContext) => boolean,
  admitted: (ctx: SuperContext, name: string) => boolean): void {
  const ordinaryPreEditFile = join(skillRoot, ordinaryPreEdit);
  const stacked = (ctx: SuperContext) => active(ctx) && admitted(ctx, "superstack");
  const ordinaryRoute = (ctx: SuperContext) => {
    if (admitted(ctx, "programming")) return `skill://${ordinaryPreEdit}`;
    if (admitted(ctx, "superstack")) return ordinaryPreEditFile;
  };

  // Superstack's context hook establishes the current user turn's grant before this hook runs.
  pi.on("context", (event, ctx) => {
    const tools = pi.getActiveTools();
    const route = stacked(ctx) ? `skill://${preEdit}` : ordinaryRoute(ctx);
    const hasReader = tools.some(name => readers.has(name));
    const mayEdit = tools.some(name => editors.has(name) || name === "eval");
    const routes = Object.entries(decisionRoutes).flatMap(([path, condition]) =>
      admitted(ctx, path.split("/", 1)[0]) ? [`- skill://${path}: ${condition}`] : []);
    if (route && hasReader && mayEdit) {
      routes.push(`- ${route}: ${editCondition}`);
    }

    if (!routes.length) return;
    const text = `<${decisionSkillTag}>
Before making or delegating one of these decisions, read the matching procedure in full. Reuse it while the decision and evidence are unchanged. If unavailable, report the limit. A resume or failure notice does not grant permission to act.
${routes.join("\n")}
</${decisionSkillTag}>`;
    const messages = [...event.messages];
    insertWorkflowGuidance(messages, ctx, text);
    return { messages };
  });
}
