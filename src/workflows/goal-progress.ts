import { statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { isRecord } from "./goal-evidence";

export type GoalToolResult = {
  readonly toolCallId: string;
  readonly parentToolCallId?: string;
  readonly toolName: string;
  readonly input: Record<string, unknown>;
  readonly details?: unknown;
  readonly content?: readonly unknown[];
  readonly isError: boolean;
};

function rows(value: unknown): readonly Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

const resultText = (event: GoalToolResult) => rows(event.content).find(part => part.type === "text")?.text;

function fingerprint(...identity: readonly unknown[]) {
  return Bun.hash(JSON.stringify(identity, (_, value: unknown) =>
    isRecord(value) ? Object.fromEntries(Object.keys(value).sort().map(name => [name, value[name]])) : value));
}

type Digest = ReturnType<typeof fingerprint>;

// OMP inherits conventions only when the replacement doesn't supply its own.
function fileWrite(content: unknown, previous?: { readonly bom?: boolean; readonly crlf?: boolean }) {
  if (typeof content !== "string") return { digest: fingerprint(content) };
  const text = previous?.crlf && !content.includes("\r") ? content.replaceAll("\n", "\r\n") : content;
  const bom = text.startsWith("\uFEFF") || (text.length > 0 && previous?.bom === true);
  const body = text.replace(/^\uFEFF/, "");
  const lf = text.indexOf("\n");
  return {
    digest: fingerprint(bom, body),
    body: fingerprint(body.replaceAll("\r\n", "\n")),
    bom,
    crlf: lf > 0 && text[lf - 1] === "\r",
  };
}

// A streamed page can stop before EOF without a truncation flag. Column
// cuts and context ellipses can also leave the displayed row count intact.
function coversFile(details: Record<string, unknown>, text: string, lines: unknown) {
  if (details.raw && typeof details.fileSize === "number") return details.fileSize === Buffer.byteLength(text);
  const limits = isRecord(details.meta) && details.meta.limits;
  if (isRecord(limits) && limits.columnTruncated) return false;
  if (Array.isArray(lines)) return lines.length === details.totalLines && lines.every((line, i) => line === i + 1);
  const selector = isRecord(details.readTarget) ? details.readTarget.sel : undefined;
  return details.fileSize === undefined && (selector === undefined || selector === "raw");
}

export function createGoalProgress(cwd: string) {
  // Undefined is the whole file; a member write invalidates it and vice versa.
  const writes = new Map<string, Map<string | undefined, ReturnType<typeof fileWrite>>>();
  // A receipt is final for one-shot events. A read keeps its latest digest
  // instead, until an opaque selection has demonstrated its one variation.
  const seen = new Map<Digest, Digest | "final">();

  function localPath(path: string) {
    return resolve(cwd, path.startsWith("~/") ? homedir() + path.slice(1) : path);
  }

  function writeSelector(path: string, input: unknown, receipt: unknown) {
    if (typeof input !== "string") return;
    for (let i = input.indexOf(":"); i >= 0; i = input.indexOf(":", i + 1)) {
      if (localPath(input.slice(0, i)) !== path) continue;
      // OMP reports the canonical archive member. Never normalize opaque row keys as paths.
      const member = typeof receipt === "string" && /^Successfully wrote \d+ bytes to (.+)/.exec(receipt);
      return member ? member[1] : input.slice(i + 1);
    }
  }

  function transition(identity: readonly unknown[], value?: unknown, mode?: "opaque") {
    const key = fingerprint(identity);
    const previous = seen.get(key);
    if (previous === "final") return "repeat";
    const state = value === undefined ? "final" : fingerprint(value);
    if (previous === state) return "repeat";
    const changed = previous !== undefined;
    seen.set(key, changed && mode === "opaque" ? "final" : state);
    return changed ? "changed" : "initial";
  }

  function invalidate(paths: readonly unknown[]) {
    for (const path of paths) {
      if (typeof path === "string" && path) writes.delete(localPath(path));
    }
  }

  // Even a failed tool can commit changes (e.g. an edit with rejected hunks).
  // Omitted change cards prove progress but don't identify a file to invalidate.
  function changedFiles(name: string, details: Record<string, unknown>) {
    if (name === "edit") {
      const paths = Array.isArray(details.editedPaths) ? details.editedPaths : [];
      const diff = typeof details.diff === "string" && details.diff.length > 0;
      if (!paths.length && details.diffOmitted !== true && !diff) return false;
      invalidate(paths);
      invalidate([details.path, details.sourcePath]);
      return true;
    }
    if (name === "ast_edit" && details.applied === true &&
      typeof details.filesTouched === "number" && details.filesTouched > 0) {
      if (Array.isArray(details.files)) invalidate(details.files);
      return true;
    }
    if (name !== "bash" && name !== "eval") return false;
    const changes = rows(details.changes);
    for (const { inner, args } of changes) {
      if (isRecord(inner)) invalidate([inner.resolvedPath ?? inner.path, inner.sourcePath]);
      else if (isRecord(args)) invalidate([args.path, args.rename]);
    }
    return changes.length > 0 || (typeof details.changesOmitted === "number" && details.changesOmitted > 0);
  }

  function completed(phase: unknown, content: unknown) {
    if (typeof content === "string" && content) transition(["todo", phase, content]);
  }

  function todos(phases: unknown) {
    const before = seen.size;
    for (const phase of rows(phases)) {
      for (const task of rows(phase.tasks)) {
        if (task.status === "completed") completed(phase.name, task.content);
      }
    }
    return seen.size !== before;
  }

  function delivery(details: unknown) {
    const before = seen.size;
    for (const job of rows(isRecord(details) && details.jobs)) {
      // wait consumes the same job that would otherwise arrive via async-result.
      const id = job.jobId ?? job.id;
      // A cancelling shell child is still "running" in wait snapshots.
      const settled = job.status === "completed" || job.status === "failed" || job.status === "cancelled";
      if (typeof id === "string" && id && settled) transition(["delivery", id]);
    }
    return seen.size !== before;
  }

  function tool(event: GoalToolResult): "progress" | "observation" | "repeat" {
    const { toolName, input } = event;
    const details = isRecord(event.details) ? event.details : undefined;
    if (details && changedFiles(toolName, details)) return "progress";
    if (!event.isError && details) {
      if (toolName === "wait") return delivery(details) ? "progress" : "repeat";
      if (toolName === "todo" && details.op !== "view" && !details.uncommitted) {
        // Native transitions exclude tasks already complete before this call.
        const before = seen.size;
        const tasks = rows(details.completedTasks);
        for (const task of tasks) completed(task.phase, task.content);
        if (tasks.length || details.op === "done") return seen.size !== before ? "progress" : "repeat";
      }
      if (toolName === "read") {
        const { displayContent } = details;
        const source = isRecord(details.readTarget) ? details.readTarget : {};
        const path = typeof source.path === "string" ? localPath(source.path) : undefined;
        const target = [path ?? input.path, source.sel];
        if (isRecord(displayContent) && typeof displayContent.text === "string") {
          const { text, startLine, lineNumbers } = displayContent;
          // Direct raw pages can end early; Eval returns the entire selection.
          const end = Array.isArray(lineNumbers) ? lineNumbers.at(-1) : undefined;
          const bound = details.raw && end !== details.totalLines ? end : undefined;
          const view = startLine === 1 ? text.replace(/^\uFEFF/, "") : text;
          const change = transition(["read", target, bound], [startLine, lineNumbers, view]);
          const previous = path ? writes.get(path)?.get(undefined)?.body : undefined;
          if (path && previous !== undefined) {
            // Only a complete view can contradict a write on its first read.
            // Ordinary displays omit the final line terminator.
            const body = view.replaceAll("\r\n", "\n");
            const differs = coversFile(details, text, lineNumbers)
              ? previous !== fingerprint(body) && (details.raw || previous !== fingerprint(`${body}\n`))
              : change === "changed";
            if (differs && writes.delete(path)) return "progress";
          }
          return change === "repeat" ? "repeat" : "progress";
        }
        // Raw multi-ranges conflate source bytes and diagnostics. We can
        // observe that a selection varies once, not certify each new body.
        if (details.raw === true && details.rowPrefixes === false) {
          const text = resultText(event);
          if (typeof text === "string") return transition(["raw", target], text, "opaque") === "repeat" ? "repeat" : "observation";
        }
      }
      if (toolName === "write" && !details.touchesNoFiles && typeof details.resolvedPath === "string") {
        const path = localPath(details.resolvedPath);
        const written = writes.get(path);
        const source = isRecord(details.meta) && details.meta.source;
        const sqlite = isRecord(source) && source.type === "path" && source.value === details.resolvedPath;
        const receipt = resultText(event);
        // OMP acknowledges ignored inserts too. Only a revision change is new evidence.
        if (sqlite && typeof receipt === "string" && receipt.startsWith("Inserted row into ")) {
          written?.delete(undefined);
          const version = [path, `${path}-wal`].map(file => statSync(file, { bigint: true, throwIfNoEntry: false })?.mtimeNs.toString());
          return transition(["sqlite", path], version) === "repeat" ? "repeat" : "observation";
        }
        const selector = writeSelector(path, input.path, receipt);
        const previous = written?.get(selector);
        const content = selector === undefined ? fileWrite(input.content, previous) : { digest: fingerprint(input.content) };
        if (previous?.digest === content.digest) return "repeat";
        if (written && selector !== undefined) {
          written.delete(undefined);
          written.set(selector, content);
        } else writes.set(path, new Map([[selector, content]]));
        return "progress";
      }
    }
    // OMP already removes injected intent from tool_result.input. A new
    // execution is a reason to keep working, not proof that earns a retry.
    const action = toolName === "eval" ? [input.language, input.code, input.reset === true, event.isError] :
      toolName === "bash" ? [input.command, input.name, input.pty ?? Boolean(input.name), event.isError] : input;
    return transition(["observation", toolName, action]) === "initial" ? "observation" : "repeat";
  }

  return { tool, delivery, todos };
}
