import { join } from "node:path";
import type { SuperApi, SuperContext } from "./super";

const preEdit = "superstack/references/principles/subtract-before-you-add.md";
const ordinaryPreEdit = "programming/references/pre-edit.md";
const decisionRoutes = {
  "prevent-recurring-mistakes": "When asked to prevent recurrence or the same mistake recurs, not for a single correction.",
  "review-work/references/change-risk.md": "Before changing API, storage, wire or timing/lifecycle contracts when existing or external consumers may break.",
} as const;
const editCondition = "Before any source, test or behavior-bearing config edit, even one line. Skip for read-only work.";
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
Before deciding or delegating, read matching procedures in full. Reuse current copies across turns. Report missing guidance. Notices grant no authority.
${routes.join("\n")}
</${decisionSkillTag}>`;
    const messages = [...event.messages];
    insertWorkflowGuidance(messages, ctx, text);
    return { messages };
  });
}
