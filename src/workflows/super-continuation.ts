import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const requestLead = /^(?:(?:can|could|would|will) you\s+(?!mind\b)|I (?:want|need|would like)(?: you)? to\s+|I['’]d like you to\s+|let['’]s\s+)?(?:please\s+)?(?:help me\s+(?:to\s+)?)?(?:just\s+|only\s+)?/i;
const status = /^(?:status only\b|상태만\s*(?:알려|말)|(?:(?:(?:give|show)\s+(?:me\s+)?(?:the\s+)?(?:current\s+)?)?status|what(?:'s| is) (?:the )?(?:current )?status|상태(?:만)?(?:\s*알려줘)?|어디까지\s*(?:했어|됐어))[\s.!?]*$)/i;
const stop = /^(?:off|멈춰|(?:pause|stop)(?:\s+(?:here|the (?:work|run|task)))?)[\s.!?]*$/i;
const checkpoint = /^(?:(?:continue|resume)(?:\s+from\s+(?:the\s+)?(?:active|current)\s+(?:checklist|checkpoint))?|review\s+(?:the\s+)?(?:active|current)\s+(?:checklist|checkpoint)|(?:(?:남은|기존|하던)\s+(?:작업|일)(?:을|은)?\s*)?계속(?:\s*진행)?(?:\s*해(?:\s*(?:줘|주(?:세요|십시오|실래요)))?|\s*하(?:세요|십시오))?)(?:[,\s]+(?:and\s+)?(?:(?:keep|leave|preserve|keeping)\b|without\s+(?:chang|modif|alter)[a-z]+)[^.!?;]*)?[\s.!?]*$/i;

// All controls preserve Prewalk settings; only a continuation can carry an
// existing Research authorization into a new request.
export function continuationIntent(text: string): "status" | "stop" | "continue" | undefined {
  const words = text.trim().replace(requestLead, "");
  if (stop.test(words)) return "stop";
  if (status.test(words)) return "status";
  if (checkpoint.test(words)) return /^review\b/i.test(words) ? "status" : "continue";
}

type Continuation = { readonly fingerprint: object; readonly reason: string };

export function readResearchContinuation(cwd: string, sessionId: string): Continuation | undefined {
  const path = join(cwd, "doc/super-research", sessionId, "goals.json");
  if (!existsSync(path)) return;
  const research: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (typeof research !== "object" || research === null || !("status" in research) || research.status !== "active" ||
    !("goals" in research) || !Array.isArray(research.goals)) return;
  // Older checkpoints have no binding. An explicit binding must match this session.
  if ("run_id" in research && research.run_id !== sessionId) return;
  const goals = research.goals.filter((goal: unknown): goal is Record<string, unknown> => typeof goal === "object" && goal !== null);
  const completedIds = new Set(goals.flatMap(goal => goal.status === "complete" && typeof goal.id === "string" ? [goal.id] : []));
  const ready = goals.some(goal => {
    if (goal.status !== "pending" && goal.status !== "in_progress") return false;
    const dependencies = goal.depends_on ?? [];
    return Array.isArray(dependencies) && dependencies.every(id => completedIds.has(id));
  });
  if (!ready) return;
  return {
    fingerprint: research,
    reason: `Resume SUPER Research from ${path}. Read the brief and ledger beside it, continue the next eligible research goal, and record the source evidence and citations required by its criteria before checkpointing. Respect cancellation, approval requirements and blocked or paused goals.`,
  };
}
