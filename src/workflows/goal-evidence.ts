import type { SuperContext, SuperSessionEntry } from "./super";

export const goalOwnerType = "omp-super:goal-owner";

type Evidence = {
  readonly kind: "user" | "observation" | "assistant";
  readonly text: string;
  readonly time: number;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// OMP owns these live arrays. Consume synchronously; reacquire after any await.
export function branchView({ sessionManager }: SuperContext) {
  return sessionManager.getBranchView?.() ?? sessionManager.getBranch();
}

export function sessionView(ctx: SuperContext, branch?: readonly SuperSessionEntry[]) {
  const manager = ctx.sessionManager;
  return manager.getEntriesView?.() ?? manager.getEntries?.() ?? branch ?? branchView(ctx);
}

function latestTodoSnapshot(branch: readonly SuperSessionEntry[], end = branch.length): {
  readonly entry: SuperSessionEntry;
  readonly phases: readonly unknown[];
} | undefined {
  for (let i = end - 1; i >= 0; i--) {
    const { type, customType, data, message } = branch[i];
    // Eval bridge commits and edits outside the todo tool use user_todo_edit.
    let phases: unknown;
    if (type === "custom" && customType === "user_todo_edit" && isRecord(data)) phases = data.phases;
    if (type === "message" && isRecord(message) && message.role === "toolResult" &&
      message.toolName === "todo" && !message.isError && isRecord(message.details) &&
      message.details.op !== "view" && !message.details.uncommitted) {
      phases = message.details.phases;
    }
    if (Array.isArray(phases)) return { entry: branch[i], phases };
  }
  return undefined;
}

export function latestGoalTodos(ctx: SuperContext, admissionTime?: unknown): readonly unknown[] | undefined {
  const branch = branchView(ctx);
  // Persistence can outrun extension callbacks. Seed only from the prefix
  // preceding this continuation, not a completion it has already produced.
  const admission = typeof admissionTime === "number" ? branch.findLastIndex(entry =>
    entry.type === "custom_message" && entry.customType === "goal-continuation" &&
    journalTime(entry.timestamp) === admissionTime) : -1;
  return latestTodoSnapshot(branch, admission < 0 ? branch.length : admission)?.phases;
}

export function hasOpenTodos(ctx: SuperContext, goalId: string, purpose: "completion" | "recovery"): boolean {
  const branch = branchView(ctx);
  const snapshot = latestTodoSnapshot(branch);
  if (!snapshot) return false;
  const sessionId = ctx.sessionManager.getSessionId();
  // Tree navigation can leave the live goal's owner on a different branch.
  // Recovery requires branch ownership; completion uses session commit order.
  const history = purpose === "completion" ? sessionView(ctx, branch) : branch;
  const owner = history.findLastIndex(entry => entry.type === "custom" && entry.customType === goalOwnerType &&
    isRecord(entry.data) && entry.data.sessionId === sessionId && entry.data.goalId === goalId);
  if (owner < 0) return false;
  // Both OMP snapshots share entry objects. An inherited list cannot veto completion.
  if (purpose === "completion" && history.lastIndexOf(snapshot.entry) <= owner) return false;
  return snapshot.phases.some(phase => isRecord(phase) && Array.isArray(phase.tasks) &&
    phase.tasks.some(task => isRecord(task) &&
      (task.status === "pending" || task.status === "in_progress" || task.status === "blocked")));
}

function messageTime(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15
    ? value : undefined;
}

function journalTime(value: unknown): number | undefined {
  if (typeof value !== "string") return;
  const time = messageTime(Date.parse(value));
  // SessionManager persists Date#toISOString(), not the permissive Date.parse input grammar.
  if (time !== undefined && new Date(time).toISOString() === value) return time;
}

function publicText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.flatMap(block =>
    isRecord(block) && block.type === "text" && typeof block.text === "string" ? [block.text] : [],
  ).join("\n");
}

function nativeText(content: unknown): string | undefined {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return;
  const [first, ...attachments] = content;
  if (isRecord(first) && first.type === "text" && typeof first.text === "string" &&
    attachments.every(block => isRecord(block) && block.type === "image")) return first.text;
}

const deliverySource = "background job delivery";
const jobHeader = /^── Job ([^\s()]+)(?: \([^\r\n]*\))? ──$/;

function completeCapture(meta: unknown): boolean {
  if (meta === undefined) return true;
  if (!isRecord(meta) || Object.keys(meta).some(key => key !== "source")) return false;
  const { source } = meta;
  return source === undefined || (isRecord(source) && typeof source.value === "string" && Boolean(source.value) &&
    (source.type === "path" || source.type === "url" || source.type === "internal"));
}

function deliveredOutput(content: string, details: unknown): string | undefined {
  if (!isRecord(details) || !isRecord(details.meta) || !isRecord(details.meta.source) ||
    details.meta.source.type !== "report" || details.meta.source.value !== deliverySource ||
    !Array.isArray(details.jobs) || !details.jobs.length) return;

  const jobs: unknown[] = details.jobs;
  const envelope = /^<system-notice>\n([\s\S]*)\n<\/system-notice>$/.exec(content.trimEnd());
  if (!envelope) return;
  const notice = envelope[1];
  // The host escapes these tags in all interpolated fields of the notice.
  if (/<(?=\s*\/?\s*(?:irc|tangent-notice|system-[a-z][a-z-]*)(?![\w-]))/i.test(notice)) return;

  const single = jobs.length === 1;
  const intro = single ? "" : `${jobs.length} background jobs have completed. Resume your work using the results below.\n`;
  if (!notice.startsWith(intro)) return;
  const batch = single ? notice : notice.slice(intro.length).trimStart();
  const headers = single
    ? [...batch.matchAll(/^Background job ([^\s()]+)(?: \([^\r\n]*\))? has completed\.\nResume your work using the result below\.\n+/g)]
    : [...batch.matchAll(/^── Job [^\n]*$/gm)];
  // An output line can imitate a header. Never take a segment unless every header
  // accounts for exactly one job and agrees with the structured order.
  if (headers.length !== jobs.length || headers[0].index !== 0) return;
  const ids = new Set<string>();
  const output: string[] = [];
  for (const [index, job] of jobs.entries()) {
    const header = headers[index];
    const id = single ? header[1] : jobHeader.exec(header[0])?.[1];
    if (!id || /[<>]/.test(id) || ids.has(id) || !isRecord(job) || job.jobId !== id ||
      (job.type !== "bash" && job.type !== "task" && job.type !== "eval") ||
      (job.status !== "completed" && job.status !== "failed")) return;
    ids.add(id);
    if (job.type !== "bash" || job.agentId !== undefined || job.schema !== undefined || !completeCapture(job.meta)) continue;
    const text = processOutput(batch.slice(header.index + header[0].length, headers[index + 1]?.index), job.status === "failed");
    if (text) output.push(text);
  }
  // Keep job boundaries visible so a quotation cannot splice two outputs.
  return output.length ? output.join("\n\0\n") : undefined;
}

function processOutput(payload: string, failed: boolean): string | undefined {
  const text = payload.trim();
  if (/^(?:User's \/tan tangent,|Structured output:|Agent: (?:agent|history):\/\/|<\/?task-result\b|\[exit code )/m.test(text) ||
    /^(?:\[Output truncated\b|\[raw output:|Full output: local:\/\/)/m.test(text)) return;
  // Failed async jobs can also be execution-layer exceptions. Only a captured
  // command with the native final exit-status footer supplies terminal output.
  if (failed && !/\nCommand exited with code -?[1-9]\d*$/.test(text)) return;
  const footer = /^(?:Wall time: \d+\.\d{2} seconds$|Command exited with code -?\d+$|Reset before the next call:|Ran in a copy of the busy session shell;|Background jobs started here run in a copy of the busy session shell;|Write to [\w+.-]+:\/\/|(?:out|proc|agent|history|local):\/\/\S*: )/m.exec(text);
  const output = (footer ? text.slice(0, footer.index) : text).trim();
  if (output && !/^\(no output(?:, exit code 0)?\)$/.test(output)) return output;
}

function customEvidence(message: SuperSessionEntry | Record<string, unknown>, time: number): Evidence | undefined {
  if (message.display !== true || (message.excludeFromContext !== undefined && message.excludeFromContext !== false)) return;
  const text = nativeText(message.content);
  if (!text?.trim()) return;

  if (message.customType === "skill-prompt" && message.attribution === "user") {
    // The rendered envelope can contain arbitrary SKILL.md text and expanded
    // mentions. OMP persists the unexpanded, user-supplied arguments separately.
    const { details } = message;
    const header = /^\[IMPORTANT: User invoked the "([^"\r\n]+)" skill; follow its instructions\. Full skill below\.\]\r?\n/.exec(text);
    if (header && isRecord(details) && details.name === header[1] &&
      typeof details.path === "string" && details.path.trim() &&
      (details.args === undefined || typeof details.args === "string")) {
      return { kind: "user", text: details.args ?? "", time };
    }
  }
  if (message.customType === "async-result" && message.attribution === "agent") {
    const output = deliveredOutput(text, message.details);
    if (output) return { kind: "observation", text: output, time };
  }
}

export function goalEvidence(entry: SuperSessionEntry): Evidence | undefined {
  if (entry.type === "custom_message") {
    const time = journalTime(entry.timestamp);
    if (time !== undefined) return customEvidence(entry, time);
    return;
  }
  if (entry.type !== "message" || !isRecord(entry.message)) return;
  const message = entry.message;
  const time = messageTime(message.timestamp);
  if (time === undefined) return;
  if (message.role === "custom") return customEvidence(message, time);
  if (message.excludeFromContext === true) return;
  const text = publicText(message.content);
  if (message.role === "user" && (message.attribution === undefined || message.attribution === "user") &&
    message.synthetic !== true && message.parentIrc === undefined) {
    return { kind: "user", text, time };
  }
  if (message.role === "assistant" && text) return { kind: "assistant", text, time };
  if (message.role === "toolResult" && typeof message.toolName === "string" && message.toolName &&
    !["ask", "goal", "todo"].includes(message.toolName) && text.trim()) {
    return { kind: "observation", text: text.trim(), time };
  }
}
