import type { SuperSessionEntry } from "./super";

const record = (value: unknown): Readonly<Record<string, unknown>> | undefined =>
  typeof value === "object" && value !== null ? value as Record<string, unknown> : undefined;

export function todoSnapshot(phases: unknown) {
  if (!Array.isArray(phases)) return;
  const rows: readonly unknown[] = phases;
  return rows.flatMap(phase => {
    const tasks = record(phase)?.tasks;
    if (!Array.isArray(tasks)) return [];
    const items: readonly unknown[] = tasks;
    return items.flatMap(task => {
      const item = record(task);
      return typeof item?.status === "string" ? [{ status: item.status, content: item.content }] : [];
    });
  });
}

export function todoResult(message: Readonly<Record<string, unknown>> | undefined) {
  if (message?.role !== "toolResult" || message.toolName !== "todo" || message.isError) return;
  const details = record(message.details);
  if (details?.op !== "view") return todoSnapshot(details?.phases);
}

export function latestTodoSnapshot(branch: readonly SuperSessionEntry[], resume: boolean) {
  // OMP journals direct calls as tool results and Eval/sideband changes as
  // user_todo_edit. A completed or empty snapshot supersedes earlier work.
  for (let index = branch.length - 1; index >= 0; index--) {
    const entry = branch[index];
    const message = entry.type === "message" || entry.type === "custom_message" ? record(entry.message) : undefined;
    if (!resume && (message?.role === "user" || message?.customType === "skill-prompt") &&
      message.attribution !== "agent" && message.synthetic !== true) {
      return undefined;
    }
    const tasks = todoEntry(entry);
    if (tasks) return tasks;
  }
}

export function todoEntry(entry: SuperSessionEntry) {
  if (entry.type === "custom" && entry.customType === "user_todo_edit") return todoSnapshot(record(entry.data)?.phases);
  if (entry.type === "message") return todoResult(record(entry.message));
}
