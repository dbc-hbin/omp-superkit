import { join } from "node:path";
import { nativeSkillDetails } from "./native-skill";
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
    const scope = event.messages.findLastIndex(message => message.role === "user" || nativeSkillDetails(message) ||
      message.role === "branchSummary" || message.role === "compactionSummary");
    const request = event.messages[scope];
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
    // Child briefs and branch summaries can have no operator-attributed row. Keep their task last.
    // A compaction summary replays as Anthropic's native `compaction` block, which must open the
    // conversation (400 compaction_block_misplaced otherwise), so the reminder goes after it.
    const at = request?.role === "compactionSummary" ? scope + 1 : Math.max(scope, 0);
    messages.splice(at, 0, {
      role: "developer", attribution: "agent", timestamp: request?.timestamp ?? 0, content: [{ type: "text", text }],
    });
    return { messages };
  });
}
