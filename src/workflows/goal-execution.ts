import type { GoalToolResult } from "./goal-progress";
import type { SuperApi, SuperContext } from "./super";

type Cell = { pending: Set<string>; children: GoalToolResult[] };

// Nested tools run outside OMP's ordered message stream. Only associate them
// while their parent Eval is executing; a result cannot open a new invocation.
export function registerEvalInvocations(pi: SuperApi, backgroundOwns: (ctx: SuperContext, id: string) => boolean) {
  const cells = new Map<string, Cell>();
  // A manual Eval never enters the model's journal. Its result owns the
  // children only as long as the host holds the result itself.
  const results = new WeakMap<object, GoalToolResult[]>();

  pi.on("tool_call_final", (event, ctx) => {
    if (ctx.agent.kind !== "main") return;
    if (event.parentToolCallId) {
      cells.get(event.parentToolCallId)?.pending.add(event.toolCallId);
    } else if (event.toolName === "eval" && !backgroundOwns(ctx, event.toolCallId)) {
      // A reused ID alone cannot distinguish a live background job's children.
      cells.set(event.toolCallId, { pending: new Set(), children: [] });
    }
  });

  pi.on("tool_result", (event, ctx) => {
    if (ctx.agent.kind !== "main") return;
    if (event.parentToolCallId) {
      const cell = cells.get(event.parentToolCallId);
      if (cell?.pending.delete(event.toolCallId)) cell.children.push(event);
    } else if (event.toolName === "eval") {
      const cell = cells.get(event.toolCallId);
      cells.delete(event.toolCallId);
      if (cell?.children.length && event.details && typeof event.details === "object") results.set(event.details, cell.children);
    }
  });

  return {
    take(details: unknown) {
      if (!details || typeof details !== "object") return [];
      const children = results.get(details);
      results.delete(details);
      return children ?? [];
    },
    reset: () => cells.clear(),
  };
}
