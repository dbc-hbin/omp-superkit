import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Continuation = { readonly fingerprint: string; readonly reason: string };

export function readResearchContinuation(cwd: string, sessionId: string): Continuation | undefined {
  const path = join(cwd, "doc/super-research", sessionId, "goals.json");
  if (!existsSync(path)) return;
  const raw = readFileSync(path, "utf8");
  const research: unknown = JSON.parse(raw);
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
    fingerprint: raw,
    reason: `Resume SUPER Research from ${path}. Read the brief and ledger beside it, continue the next eligible research goal, and record the source evidence and citations required by its criteria before checkpointing. Respect cancellation, approval requirements and blocked or paused goals.`,
  };
}
