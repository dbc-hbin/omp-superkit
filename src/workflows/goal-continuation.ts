import type { SuperApi, SuperContext, SuperStopEvent } from "./super";
import { messageText } from "./native-skill";
import { branchView, hasOpenTodos, isRecord, latestGoalTodos, sessionView } from "./goal-evidence";
import { registerEvalInvocations } from "./goal-execution";
import { createGoalProgress, type GoalToolResult } from "./goal-progress";
import { continuationIntent } from "./super-continuation";
import { isUser } from "./superstack-prompt";

type Message = Readonly<Record<string, unknown>>;

const recovery = `The native goal is still active. The last automatic turn returned without new tool activity.
Use the current goal and latest user instructions to choose and execute the next authorized unfinished step now. A partial-result recap is not a next step. Skip a blocked item only when the user's scope and actual dependencies allow it. Do not repeat the same reads or checks just to keep the loop alive. If all remaining authorized work is blocked, explain the concrete external prerequisite; do not claim completion.`;
const asyncRecoveryType = "omp-super:goal-async-recovery";
// Only a receipt from the main request gate spends the background allowance.
const asyncDeliveredType = "omp-super:goal-async-recovery-delivered";
// The journal and side requests such as /btw see only the inert marker.
const asyncRecoveryMarker = "Superkit background-recovery checkpoint; it carries no instruction.";
const asyncRecovery = `The active SUPER goal yielded with open TODOs while background work is still running. This is a one-time recovery turn, not a job result or new user authorization.
Do the next authorized unfinished step now only if it can proceed independently of the running work. Respect the user's scope and TODO order. Use existing evidence; never rerun, cancel, or collect an unfinished job early. If only pending work remains, yield to OMP's normal result delivery rather than reporting partial work as finished.`;

const record = (value: unknown) => isRecord(value) ? value : undefined;

type ProviderContext = { readonly messages: Message[] };
/** `redact` applies the session's outbound secret redaction to text added after OMP applied it. */
type ModelCallGate = (context: ProviderContext, redact: (text: string) => string) =>
  { readonly stop: true; readonly reason: string } | undefined;
type RecoveryHost = {
  enabled(ctx: SuperContext): boolean;
  submitsInput(data: string, confirming: boolean): boolean;
  backgroundOwns?(ctx: SuperContext, callId: string): boolean;
  /** Adds a pre-model gate to this context's own agent; undefined when the host cannot. */
  installGate(ctx: SuperContext, gate: ModelCallGate): (() => void) | undefined;
};

async function loadRecoveryHost(): Promise<RecoveryHost> {
  const [{ lookup }, { findScopedSettings }, { decodeInput }, { AgentRegistry }, { listKeyId }] = await Promise.all([
    import("@oh-my-pi/pi-coding-agent/config/registry"),
    import("@oh-my-pi/pi-coding-agent/config/settings"),
    import("@oh-my-pi/pi-tui/driver/input/decoder"),
    import("@oh-my-pi/pi-coding-agent/registry/agent-registry"),
    import("@oh-my-pi/pi-coding-agent/config/keybindings/matchers"),
  ]);
  const continuationModes = lookup("goal.continuationModes");
  const localSession = (ctx: SuperContext) => {
    const session = ctx.agent.id ? AgentRegistry.global().get(ctx.agent.id)?.session : undefined;
    return session?.sessionManager === ctx.sessionManager ? session : undefined;
  };
  return {
    enabled(ctx) {
      const scope = findScopedSettings(ctx.cwd);
      const modes = scope && continuationModes?.get(scope);
      return Array.isArray(modes) && modes.includes("interactive");
    },
    submitsInput: (data, confirming) => decodeInput(data, { kitty: true }).some(event => {
      if (event.type !== "key" || event.key.kind === "release") return false;
      const id = event.key.id;
      return confirming ? ["enter", "escape"].includes(listKeyId(id)) : id === "enter" || id === "alt+enter";
    }),
    backgroundOwns: (ctx, callId) => localSession(ctx)?.asyncJobManager
      ?.getRunningJobs({ ownerId: ctx.agent.id }).some(job => job.toolCallId === callId) ?? false,
    installGate(ctx, gate) {
      const session = localSession(ctx);
      if (!session) return;
      return session.agent?.addBeforeModelCall?.(context => gate(context, text => session.obfuscator?.obfuscate(text) ?? text));
    },
  };
}

// Symbols survive OMP's redaction spread but not JSON. Mirror the tag in the
// marker text because append-only context reuses byte-identical messages.
type WakeAttempt = {
  receipt: { sessionId: string; goalId: string; attempt: string };
  tag: symbol; input: symbol; ctx: SuperContext;
  // A merged request must keep its reply even if a retry loses the other input.
  state: "queued" | "delivered" | "refused" | "merged";
};
const live = (wake: WakeAttempt) => wake.state === "queued" || wake.state === "delivered";
const matchesWake = (message: Message, wake: WakeAttempt) =>
  message.customType === asyncRecoveryType && record(message.details)?.attempt === wake.receipt.attempt;
const isAssistant = (message: Message) => message.role === "assistant";
type Goal = {
  id: string;
  progress: ReturnType<typeof createGoalProgress>;
  spent: boolean;
  run?: { input: symbol; phase: "native" | "proposed" | "admitted" | "recovering" };
};
type Loop = {
  input: symbol;
  final?: unknown;
  wait: boolean;
  outcome?: "advanced" | "pause";
  calls?: Map<string, Message>;
};

function isAgentDirective(message: Message): boolean {
  return message.role === "custom" && message.attribution === "agent" && message.display === false;
}

function pendingWait(event: GoalToolResult) {
  if (event.isError || event.toolName !== "wait") return false;
  const details = record(event.details);
  return details?.expired === true ||
    (Array.isArray(details?.jobs) && details.jobs.some(job => record(job)?.status === "running"));
}

export function registerGoalContinuation(pi: SuperApi, activeOwnedGoal: (ctx: SuperContext) => string | undefined,
  loadHost: () => RecoveryHost | Promise<RecoveryHost> = loadRecoveryHost) {
  // One native run may contain several agent loops (TODO reminders, recovery, etc.).
  // The allowance belongs to the goal, not to a single model call or run.
  let goal: Goal | undefined;
  let asyncSent: WakeAttempt | undefined;
  let removeGate: (() => void) | undefined;
  let host: RecoveryHost | undefined;
  let removeInputObserver: (() => void) | undefined;
  // Drop opens a native selector. Its cancellation emits no goal event, so
  // the undecided input lasts until a selector response or another submission.
  const confirmingDrop = Symbol("confirming drop");
  let operatorInput = Symbol();
  let loop: Loop | undefined;
  const executions = registerEvalInvocations(pi, (ctx, id) => host?.backgroundOwns?.(ctx, id) ?? false);
  // A key invalidates an in-flight attempt. Only main-session input owns commands.
  const observeTerminal = (ctx: SuperContext) => ctx.ui.onTerminalInput?.(data => {
    if (host?.submitsInput(data, operatorInput === confirmingDrop)) operatorInput = Symbol();
    return undefined;
  });
  async function restore(event: string, payload: unknown, ctx: SuperContext) {
    goal = undefined;
    loop = undefined;
    executions.reset();
    operatorInput = Symbol();
    if (event === "session_switch") {
      // Forks keep the UI. A rollback can restore the old queue, so the
      // gate must still recognize its wake even after withdrawing it.
      if (host && record(payload)?.reason !== "fork") removeInputObserver = observeTerminal(ctx);
      if (asyncSent?.state === "queued") asyncSent.state = "refused";
    }
    if (event !== "session_start") return;
    removeInputObserver?.();
    removeGate?.();
    removeGate = undefined;
    asyncSent = undefined;
    host = ctx.mode === "tui" && ctx.agent.kind === "main" && ctx.ui.onTerminalInput ? await loadHost() : undefined;
    removeGate = host?.installGate(ctx, gateRecovery);
    removeInputObserver = host && observeTerminal(ctx);
  }
  function submit(command: string) {
    operatorInput = /^\/goal[:\s]\s*drop$/i.test(command) ? confirmingDrop : Symbol();
  }
  pi.on("agent_start", () => {
    loop = { input: operatorInput, wait: false };
  });
  function messageStart(message: Message, ctx: SuperContext) {
    // Collaboration and /btw input interrupt recovery but cannot arm Superstack.
    if (isUser(message) || (message.role === "custom" && message.attribution === "user" &&
      (message.customType === "collab-prompt" || message.customType === "btw-inject"))) {
      if (goal && continuationIntent(messageText(message)) === "status") goal.run = undefined;
      else goal = undefined;
    } else if (goal && message.customType === "session-stop-continuation" && isAgentDirective(message)) {
      // The journal contains the original input, not necessarily what survived
      // context projection. Commit only the request admitted by the model gate.
      if (goal.run?.phase === "admitted") {
        goal.spent = true;
        goal.run.phase = "recovering";
      } else goal.run = undefined;
    } else if (message.customType === "goal-continuation" && isAgentDirective(message)) {
      const id = eligibleGoal(ctx);
      if (!id) return;
      if (goal?.id !== id) {
        goal = { id, progress: createGoalProgress(ctx.cwd), spent: false };
        goal.progress.todos(latestGoalTodos(ctx, message.timestamp));
      }
      goal.run = { input: operatorInput, phase: "native" };
    } else if (goal && message.customType === "async-result" && message.attribution === "agent" &&
      goal.progress.delivery(message.details)) {
      goal.spent = false;
      goal.run = undefined;
    } else if (loop && message.role === "toolResult") {
      // Tool messages are complete at start, in call order, before OMP clones details.
      const { toolCallId, toolName, details, content } = message;
      const batch = toolName === "eval" ? executions.take(details) : [];
      loop.wait = message.isError !== true && message.noop !== true &&
        (toolName === "wait" || toolName === "yield" || batch.some(pendingWait));
      if (typeof toolCallId !== "string" || typeof toolName !== "string") return;
      const input = loop.calls?.get(toolCallId);
      loop.calls?.delete(toolCallId);
      if (!goal?.run || !input) return;
      batch.push({ toolCallId, toolName, input, details, isError: message.isError === true,
        content: Array.isArray(content) ? content : undefined });
      for (const event of batch) {
        const evidence = goal.progress.tool(event);
        if (evidence === "progress") goal.spent = false;
        if (evidence !== "repeat") loop.outcome = "advanced";
      }
    }
  }
  pi.on("tool_execution_start", (event, ctx) => {
    if (!goal?.run || !loop || ctx.agent.kind !== "main") return;
    loop.calls ??= new Map();
    loop.calls.set(event.toolCallId, record(event.args) ?? {});
  });
  pi.on("message_end", ({ message }, ctx) => {
    if (loop && ctx.agent.kind === "main" && isAssistant(message)) loop.final = message.timestamp;
  });
  pi.on("goal_updated", event => {
    if (event.goal?.status !== "active" || event.goal.id !== goal?.id) goal = undefined;
  });
  const eligibleGoal = (ctx: SuperContext) => {
    if (operatorInput === confirmingDrop || ctx.mode !== "tui" || ctx.agent.kind !== "main" || !host?.enabled(ctx)) return;
    return activeOwnedGoal(ctx);
  };
  // Only this gate sees the main request after every context hook.
  function gateRecovery(context: ProviderContext, redact: (text: string) => string) {
    const messages = context.messages;
    if (goal?.run?.phase === "proposed") {
      const instruction = redact(recovery);
      const latest = messages.findLast(message => isAssistant(message) || (message.role === "developer" &&
        messageText(message).split(/\n{2,}/).some(part => part.trim() === instruction)));
      if (latest?.role === "developer") goal.run.phase = "admitted";
    }
    const wake = asyncSent;
    if (!wake) return;
    const { tag, ctx, receipt } = wake;
    for (const [index, message] of messages.entries()) {
      // Only the placeholder the context hook tagged for this attempt; user text is never matched.
      const content: readonly Record<PropertyKey, unknown>[] = Array.isArray(message.content) ? message.content : [];
      const block = content.find(part => part?.[tag] !== undefined);
      if (!block) continue;
      if (!block[tag]) wake.state = "merged";
      // A marker already in the journal without a receipt was never dispatched.
      const journaled = wake.state === "queued" && branchView(ctx).some(entry =>
        entry.type === "custom_message" && matchesWake(entry, wake));
      if (!journaled && live(wake) && wake.input === operatorInput &&
        receipt.sessionId === ctx.sessionManager.getSessionId() && eligibleGoal(ctx) === receipt.goalId) {
        if (wake.state === "queued") pi.appendEntry(asyncDeliveredType, receipt);
        wake.state = "delivered";
        // OMP redacted this request before the gate; the instruction gets the same redaction.
        messages[index] = { ...message, content: content.map(part => part === block ? { type: "text", text: redact(asyncRecovery) } : part) };
        return;
      }
      // The attempt went stale after its context pass prepared it, or other input joined it.
      if (wake.state !== "merged") {
        wake.state = "refused";
        if (index > messages.findLastIndex(isAssistant)) {
          return { stop: true as const, reason: "SUPER background recovery is no longer current" };
        }
      }
      // Other input still deserves its reply; only the stale placeholder is withdrawn.
      messages.splice(index, 1);
      return;
    }
  }
  // Commit marker removal independently. OMP keeps the last successful
  // projection if a later skill lookup or visibility refresh fails.
  pi.on("context", ({ messages }, ctx) => {
    if (ctx.agent.kind !== "main") return;
    const wake = asyncSent;
    // OMP awaits gates in registration order. Recheck after any newly installed gate.
    if ((goal?.run?.phase === "proposed" || (wake && live(wake))) && host && removeGate) {
      removeGate();
      removeGate = host.installGate(ctx, gateRecovery);
    }
    // Strip history once. Remember the last matching marker's slot in the
    // original and filtered sequences; neither array needs an identity search.
    let projected: Message[] | undefined;
    let current: { index: number; slot: number } | undefined;
    for (const [index, message] of messages.entries()) {
      if (!isAgentDirective(message) || (message.customType !== asyncRecoveryType && messageText(message) !== asyncRecovery)) {
        projected?.push(message);
        continue;
      }
      projected ??= messages.slice(0, index);
      if (wake && matchesWake(message, wake)) current = { index, slot: projected.length };
    }
    if (!projected) return;
    if (!wake || !current) return { messages: projected };
    const { index, slot } = current;
    const reply = messages.findLastIndex(isAssistant);
    // Past a reply, the wake itself must be the boundary of the trailing tool chain.
    const carry = index > reply || (wake.state === "delivered" && messages.at(-1)?.role === "toolResult" &&
      messages.findLastIndex(m => m.role !== "toolResult" && !(isAssistant(m) && m.stopReason === "toolUse")) === index);
    if (!carry) return { messages: projected };
    const alone = index < reply || messages.findLastIndex((m, position) => position === reply || (m.excludeFromContext !== true &&
      m.customType !== asyncRecoveryType && !(position < index && m.role === "custom" && m.customType === "advisor") &&
      !["branchSummary", "compactionSummary", "bashExecution", "pythonExecution", "fileMention"].includes(String(m.role)))) === reply;
    projected.splice(slot, 0, { ...messages[index], content: [
      { type: "text", text: `${asyncRecoveryMarker} Attempt ${wake.receipt.attempt}.`, [wake.tag]: alone },
      ...(alone ? [] : [{ type: "text", text: "Beside other input." }]),
    ] });
    return { messages: projected };
  });
  const canSettle = (ctx: SuperContext) => {
    if (goal?.run?.input !== operatorInput || loop?.wait || ctx.hasPendingMessages?.() ||
      ctx.ui.getEditorText?.().trim() || eligibleGoal(ctx) !== goal.id) return false;
    // OMP defers session_stop for work that holds this run. The broader
    // running list also contains observe-only services which never wake us.
    const delivery = ctx.getAsyncJobSnapshot?.()?.delivery;
    return !delivery || !(delivery.queued || delivery.delivering || delivery.pendingJobIds.length);
  };
  pi.on("agent_end", async ({ messages, willContinue, awaitingAsyncWork }, ctx) => {
    // session_stop is still busy. Only a final settle may pause the same owned goal.
    if (goal?.run && !willContinue && !awaitingAsyncWork) {
      const pause = loop?.outcome === "pause" && canSettle(ctx);
      goal.run = undefined;
      if (pause && ctx.sessionModes) {
        const result = await ctx.sessionModes.set({ mode: "goal", action: "pause" });
        if (result.ok && result.changed && result.state.goal.status === "paused") {
          ctx.ui.notify("SUPER paused the goal after recovery made no new progress. Use /super resume to continue.", "info");
        } else if (!result.ok) {
          ctx.ui.notify(`SUPER could not pause the goal: ${result.message}`, "warning");
        }
      }
    }
    // Never retry a possibly queued wake or send one we can't withdraw at dispatch.
    if (!removeGate || !awaitingAsyncWork || !loop || loop.input !== operatorInput || loop.wait ||
      ctx.isIdle?.() !== true || ctx.hasPendingMessages?.() !== false || ctx.ui.getEditorText?.().trim() !== "") return;
    const goalId = eligibleGoal(ctx);
    if (!goalId) return;
    const sessionId = ctx.sessionManager.getSessionId();
    if (asyncSent?.receipt.sessionId === sessionId && asyncSent.receipt.goalId === goalId && live(asyncSent)) return;
    const jobs = ctx.getAsyncJobSnapshot?.();
    if (!jobs?.running.length || jobs.delivery.delivering || jobs.delivery.queued || jobs.delivery.pendingJobIds.length) return;
    const last = messages.findLast(isAssistant);
    if (typeof loop.final !== "number" || last?.timestamp !== loop.final ||
      last.stopReason !== "stop" || !messageText(last).trim()) return;
    if (!hasOpenTodos(ctx, goalId, "recovery")) return;
    // Spent by a delivery receipt, or by a marker from releases that journaled the whole
    // instruction only once OMP admitted it.
    if (sessionView(ctx).some(entry => {
      const details = record(entry.type === "custom" && entry.customType === asyncDeliveredType ? entry.data :
        entry.type === "custom_message" && entry.customType === asyncRecoveryType && messageText(entry) === asyncRecovery
          ? entry.details : undefined);
      return details?.sessionId === sessionId && details.goalId === goalId;
    })) return;
    const details = { sessionId, goalId, attempt: crypto.randomUUID() };
    asyncSent = { receipt: details, tag: Symbol(), input: operatorInput, ctx, state: "queued" };
    pi.sendMessage(
      { customType: asyncRecoveryType, content: asyncRecoveryMarker, display: false, attribution: "agent", details },
      { triggerTurn: true },
    );
  });
  // A reminder can end in another empty reply. Renew the allowance only on
  // committed evidence, never because another loop started or its prose changed.
  function stop({ messages, stop_hook_active }: SuperStopEvent, ctx: SuperContext): string | undefined {
    if (!goal?.run || !loop || !removeGate || !canSettle(ctx) || (stop_hook_active && goal.run.phase !== "recovering")) return;
    if (messages.findLast(isAssistant)?.stopReason !== "stop") return;
    if (goal.progress.todos(latestGoalTodos(ctx))) {
      goal.spent = false;
      loop.outcome = "advanced";
    }
    if (loop.outcome === "advanced") return;
    if (goal.spent) {
      loop.outcome = "pause";
      return;
    }
    goal.run.phase = "proposed";
    return recovery;
  }
  return { restore, submit, messageStart, stop };
}
