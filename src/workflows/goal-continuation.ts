import type { SuperApi, SuperContext, SuperStopEvent } from "./super";
import { messageText } from "./native-skill";
import { goalOwnerType } from "./super-control";

type Message = Readonly<Record<string, unknown>>;

const recovery = `The native goal is still active. The last automatic turn returned without new tool activity.
Use the current goal and latest user instructions to choose and execute the next authorized unfinished step now. A partial-result recap is not a next step. Skip a blocked item only when the user's scope and actual dependencies allow it. Do not repeat the same reads or checks just to keep the loop alive. If all remaining authorized work is blocked, explain the concrete external prerequisite; do not claim completion.`;
const asyncRecoveryType = "omp-super:goal-async-recovery";
// Written when the model-call gate puts the instruction into a request: the goal's single
// allowance is spent. A marker without it never carried the instruction.
const asyncDeliveredType = "omp-super:goal-async-recovery-delivered";
// The journal keeps only this inert marker. The context hook tags it for the current attempt and
// only the main agent's model-call gate swaps in the instruction, so a transcript read without
// Superkit, or a side request that runs context hooks but no gate, carries no instruction.
const asyncRecoveryMarker = "Superkit background-recovery checkpoint; it carries no instruction.";
const asyncRecovery = `The active SUPER goal yielded with open TODOs while background work is still running. This is a one-time recovery turn, not a job result or new user authorization.
Do the next authorized unfinished step now only if it can proceed independently of the running work. Respect the user's scope and TODO order. Use existing evidence; never rerun, cancel, or collect an unfinished job early. If only pending work remains, yield to OMP's normal result delivery rather than reporting partial work as finished.`;

const record = (value: unknown): Message | undefined =>
  typeof value === "object" && value !== null ? value as Message : undefined;

function hasOpenTodos(ctx: SuperContext, goalId: string): boolean {
  const branch = ctx.sessionManager.getBranch();
  // The branch must belong to this goal, but entering it does not reset OMP's
  // current checklist. Its latest snapshot can predate the owner record.
  if (!branch.some(entry => entry.type === "custom" && entry.customType === goalOwnerType &&
    record(entry.data)?.goalId === goalId)) return false;
  for (let i = branch.length - 1; i >= 0; i--) {
    const entry = branch[i];
    // OMP journals direct TODO commits in tool results and outside-tool edits
    // (including Eval bridge commits) as user_todo_edit.
    let phases: unknown;
    if (entry.type === "custom" && entry.customType === "user_todo_edit") phases = record(entry.data)?.phases;
    const message = record(entry.message);
    if (entry.type === "message" && message?.role === "toolResult" && message.toolName === "todo" && !message.isError) {
      const details = record(message.details);
      if (details?.op !== "view") phases = details?.phases;
    }
    if (Array.isArray(phases)) return phases.some(phase => {
      const tasks = record(phase)?.tasks;
      return Array.isArray(tasks) && tasks.some(task => {
        const status = record(task)?.status;
        return status === "pending" || status === "in_progress" || status === "blocked";
      });
    });
  }
  return false;
}

type ProviderContext = { readonly messages: Message[] };
/** `redact` applies the session's outbound secret redaction to text added after OMP applied it. */
type ModelCallGate = (context: ProviderContext, redact: (text: string) => string) =>
  { readonly stop: true; readonly reason: string } | undefined;
type RecoveryHost = {
  enabled(ctx: SuperContext): boolean;
  submitsInput(data: string): boolean;
  /** Adds a pre-model gate to this context's own agent; undefined when the host cannot. */
  installGate(ctx: SuperContext, gate: ModelCallGate): (() => void) | undefined;
};

async function loadRecoveryHost(): Promise<RecoveryHost> {
  const [{ lookup }, { findScopedSettings }, { decodeInput }, { AgentRegistry }] = await Promise.all([
    import("@oh-my-pi/pi-coding-agent/config/registry"),
    import("@oh-my-pi/pi-coding-agent/config/settings"),
    import("@oh-my-pi/pi-tui/driver/input/decoder"),
    import("@oh-my-pi/pi-coding-agent/registry/agent-registry"),
  ]);
  const continuationModes = lookup("goal.continuationModes");
  return {
    enabled(ctx) {
      const scope = findScopedSettings(ctx.cwd);
      const modes = scope && continuationModes?.get(scope);
      return Array.isArray(modes) && modes.includes("interactive");
    },
    submitsInput: data => decodeInput(data, { kitty: true }).some(event => event.type === "key" &&
      event.key.kind !== "release" && (event.key.id === "enter" || event.key.id === "alt+enter")),
    installGate(ctx, gate) {
      // OMP has no extension API for this gate; reach only the agent that owns this context.
      const session = ctx.agent.id ? AgentRegistry.global().get(ctx.agent.id)?.session : undefined;
      if (!session || session.sessionManager !== ctx.sessionManager) return;
      return session.agent?.addBeforeModelCall?.(context => gate(context, text => session.obfuscator?.obfuscate(text) ?? text));
    },
  };
}

// Names the attempt on the placeholder block the context hook emits, with whether the request
// has other turn-driving input. OMP passes custom content arrays by reference into provider
// messages and rebuilds a block by spreading it when redaction changes its text, so the tag
// reaches the model-call gate; JSON payloads omit symbol keys. Append-only context reuses an
// earlier provider message whose serialized bytes match, so the block's text states the same
// facts as the tag: a reused block always carries the tag this request would have set.
const attemptTag = Symbol("superkit-async-recovery-attempt");
type AttemptTag = { readonly attempt: string; readonly alone: boolean };

type WakeAttempt = {
  sessionId: string; goalId: string; attempt: string; input: number; ctx: SuperContext;
  // Whether every request found carrying the attempt as fresh input had no other fresh input.
  alone?: boolean;
  // Terminal outcomes. `delivered`: this gate put the instruction into a request. Whatever then
  // happens to that request (a later host gate, an error, an interrupt), the allowance is spent,
  // since a missing reply cannot show the model never received it. `refused`: the attempt went
  // stale or will never be a request's input; requests stop carrying it.
  delivered?: true; refused?: true;
};
type Loop = {
  input: number;
  final?: unknown;
  wait: boolean;
};

function asyncRecoveryDetails(message: Message): Message | undefined {
  if (message.role === "custom" && message.customType === asyncRecoveryType &&
    message.display === false && message.attribution === "agent") return record(message.details);
}

function continuationKind(message: Message): "native" | "recovery" | undefined {
  if (message.role !== "custom" || message.attribution !== "agent" || message.display !== false) return;
  if (message.customType === "goal-continuation") return "native";
  if (message.customType === "session-stop-continuation" && message.content === recovery) return "recovery";
}

function toolActivity(messages: readonly Message[]): readonly unknown[] {
  const activity: unknown[] = [];
  for (const message of messages) {
    if (message.role === "assistant" && Array.isArray(message.content)) {
      const content: readonly unknown[] = message.content;
      for (const block of content) {
        if (typeof block === "object" && block !== null && "type" in block && block.type === "toolCall" &&
          "name" in block && "arguments" in block) activity.push(["call", block.name, block.arguments]);
      }
    } else if (message.role === "toolResult") {
      activity.push(["result", message.toolName, message.content, message.isError === true]);
    }
  }
  return activity;
}

export function registerGoalContinuation(pi: SuperApi, activeOwnedGoal: (ctx: SuperContext) => string | undefined,
  loadHost: () => RecoveryHost | Promise<RecoveryHost> = loadRecoveryHost) {
  let submitted: { readonly session: string; readonly timestamp: number; readonly kind: "native" | "recovery" } | undefined;
  let previous: { readonly session: string; readonly objective: string; readonly activity: readonly unknown[] } | undefined;
  let asyncSent: WakeAttempt | undefined;
  let removeGate: (() => void) | undefined;
  let host: RecoveryHost | undefined;
  let removeInputObserver: (() => void) | undefined;
  let operatorInput = 0;
  let stopForGoal: string | undefined;
  let loop: Loop | undefined;
  const clear = () => { submitted = undefined; previous = undefined; };
  const resetLoop = () => { clear(); loop = undefined; operatorInput++; };
  const observeSubmit = (text: string, ctx: SuperContext) => {
    operatorInput++;
    if (/^\/(?:stop-continuation|goal\s+(?:pause|drop))\s*$/i.test(text.trim())) stopForGoal = activeOwnedGoal(ctx) ?? stopForGoal;
    if (/^\/(?:resume-continuation|goal\s+resume)\s*$/i.test(text.trim())) stopForGoal = undefined;
  };
  pi.on("session_start", async (_event, ctx) => {
    resetLoop();
    removeInputObserver?.();
    removeInputObserver = undefined;
    removeGate?.();
    removeGate = undefined;
    host = undefined;
    asyncSent = undefined;
    stopForGoal = undefined;
    if (ctx.mode !== "tui" || ctx.agent.kind !== "main" || !ctx.ui.onTerminalInput) return;
    host = await loadHost();
    removeGate = host.installGate(ctx, gateRecovery);
    removeInputObserver = ctx.ui.onTerminalInput(data => {
      if (host?.submitsInput(data)) observeSubmit(ctx.ui.getEditorText?.() ?? "", ctx);
      return undefined;
    });
  });
  // A replaced session (including a reload of the same journal) settles its wake from the journal,
  // as a reopened process does. OMP can roll a switch back and restore its queue, so an undelivered
  // attempt is refused rather than forgotten: its gate still stops it if it drains alone.
  // Tree navigation keeps the session and its pending attempt.
  pi.on("session_switch", () => {
    resetLoop();
    if (asyncSent && !asyncSent.delivered) asyncSent.refused = true;
  });
  for (const event of ["session_branch", "session_tree"] as const) pi.on(event, resetLoop);
  pi.on("input", (event, ctx) => {
    if (event.source === "interactive" && ctx.agent.kind === "main") observeSubmit(event.text, ctx);
  });
  pi.on("agent_start", () => {
    submitted = undefined;
    loop = { input: operatorInput, wait: false };
  });
  pi.on("message_start", ({ message }, ctx) => {
    if (ctx.agent.kind !== "main") return;
    if (message.role === "user" && message.synthetic !== true && message.attribution !== "agent") {
      clear();
    } else {
      const kind = continuationKind(message);
      if (kind && typeof message.timestamp === "number") {
        submitted = { session: ctx.sessionManager.getSessionId(), timestamp: message.timestamp, kind };
      }
    }
  });
  pi.on("message_end", ({ message }, ctx) => {
    if (!loop || ctx.agent.kind !== "main") return;
    if (message.role === "assistant") loop.final = message.timestamp;
    if (message.role === "toolResult") {
      // An open ask has not settled the loop; a rejected ask/wait is not a
      // request to start waiting. Never inspect tool results from old loops.
      loop.wait = message.isError !== true && (message.toolName === "wait" || message.toolName === "yield");
    }
  });
  pi.on("goal_updated", ({ goal }) => { if (goal?.status !== "active") clear(); });
  const eligibleGoal = (ctx: SuperContext) => {
    if (ctx.mode !== "tui" || ctx.agent.kind !== "main" || !host?.enabled(ctx)) return;
    const modes = ctx.sessionModes?.getState();
    if (modes?.plan?.status !== "inactive" || modes.loop?.status !== "inactive") return;
    const goal = activeOwnedGoal(ctx);
    if (goal && goal !== stopForGoal) return goal;
  };
  const canAdmit = (wake: WakeAttempt, ctx: SuperContext) => wake.refused === undefined &&
    wake.sessionId === ctx.sessionManager.getSessionId() && wake.input === operatorInput && eligibleGoal(ctx) === wake.goalId;
  // OMP calls this with the provider-bound context of the request it is about to send,
  // after every context hook. Deciding from that argument keeps the decision with its
  // own request. A stop ends the run without an interrupt, so the native goal stays active.
  function gateRecovery(context: ProviderContext, redact: (text: string) => string) {
    const wake = asyncSent;
    if (!wake) return;
    const messages = context.messages;
    for (const [index, message] of messages.entries()) {
      // Only the placeholder the context hook tagged for this attempt; user text is never matched.
      const content: readonly Record<PropertyKey, unknown>[] = Array.isArray(message.content) ? message.content : [];
      const block = content.find(part => (part?.[attemptTag] as AttemptTag | undefined)?.attempt === wake.attempt);
      if (!block) continue;
      // A retry resends the original inputs plus anything queued meanwhile. The wake asks for
      // work only when nothing else happened, so any request holding other input withdraws it.
      wake.alone = wake.alone !== false && (block[attemptTag] as AttemptTag).alone;
      // OMP journals a request's inputs only after its gates pass. A journaled attempt this gate
      // never filled was appended without a turn, or its request stopped before this gate: no
      // request is known to have dispatched it, so a bare continuation cannot promote it.
      const unsent = !wake.delivered && wake.ctx.sessionManager.getBranch().some(entry => entry.type === "custom_message" &&
        entry.customType === asyncRecoveryType && record(entry.details)?.attempt === wake.attempt);
      if (wake.alone && !unsent && canAdmit(wake, wake.ctx)) {
        if (!wake.delivered) pi.appendEntry(asyncDeliveredType, { sessionId: wake.sessionId, goalId: wake.goalId, attempt: wake.attempt });
        wake.delivered = true;
        // OMP redacted this request before the gate; the instruction gets the same redaction.
        messages[index] = { ...message, content: content.map(part => part === block ? { type: "text", text: redact(asyncRecovery) } : part) };
        return;
      }
      // The attempt went stale after its context pass prepared it, or other input joined it.
      wake.refused = true;
      if (index > messages.findLastIndex(other => other.role === "assistant") && wake.alone) {
        return { stop: true as const, reason: "SUPER background recovery is no longer current" };
      }
      // Other input still deserves its reply; only the stale placeholder is withdrawn.
      messages.splice(index, 1);
      return;
    }
  }
  pi.on("context", ({ messages }, ctx) => {
    if (ctx.agent.kind !== "main") return;
    const wake = asyncSent;
    // OMP runs additional model-call gates in registration order and awaits each. Admitting
    // from the last one registered so far leaves no earlier-registered gate that could hold the
    // request while the attempt goes stale.
    if (wake && !wake.refused && host && removeGate) {
      removeGate();
      removeGate = host.installGate(ctx, gateRecovery);
    }
    const index = wake ? messages.findLastIndex(message => asyncRecoveryDetails(message)?.attempt === wake.attempt) : -1;
    const beforeReply = messages.findLastIndex(message => message.role === "assistant");
    let carry = false;
    let alone = true;
    if (wake && index >= 0) {
      // What else in the request may await a reply. Before the attempt, a row journaled without
      // a turn cannot be told apart from a job result OMP journaled before retrying its request,
      // so only OMP's advisor cards, which never start a turn, are passive there. Any other row
      // makes the wake withdraw without stopping the request. Summaries and records are history.
      const others = messages.filter((message, position) => position > beforeReply && position !== index &&
        message.excludeFromContext !== true && message.customType !== asyncRecoveryType &&
        !["branchSummary", "compactionSummary", "bashExecution", "pythonExecution", "fileMention"].includes(String(message.role)) &&
        !(position < index && message.role === "custom" && message.customType === "advisor"));
      if (index > beforeReply) {
        // A fresh attempt is always tagged, refused or not, so its gate stops it when it is the
        // request's only input and withdraws it otherwise.
        carry = true;
        alone = others.length === 0;
      } else if (wake.delivered && !wake.refused) {
        // Later requests carry a delivered instruction only within its own tool loop: only tool
        // calls and their results follow it. Any other row, including a host reminder OMP
        // appends without an input event, starts other work.
        const after = messages.slice(index + 1);
        carry = after.at(-1)?.role === "toolResult" &&
          after.every(message => message.role === "toolResult" || (message.role === "assistant" && message.stopReason === "toolUse"));
      }
    }
    let changed = false;
    const projected = messages.flatMap((message, position) => {
      if (carry && wake && position === index) {
        changed = true;
        // Still inert: only the main request's model-call gate swaps in the instruction, so
        // side requests (`/btw`), which run context hooks but no gate, never carry it. A separate
        // block marks other input, so text redaction cannot make the two cases byte-identical.
        return [{ ...message, content: [
          { type: "text", text: `${asyncRecoveryMarker} Attempt ${wake.attempt}.`, [attemptTag]: { attempt: wake.attempt, alone } },
          ...(alone ? [] : [{ type: "text", text: "Beside other input." }]),
        ] }];
      }
      // Remove historical one-shot instructions by their purpose. Only a
      // current, admitted attempt may carry this instruction into a request.
      if (message.role === "custom" && message.display === false && message.attribution === "agent" &&
        (message.customType === asyncRecoveryType || messageText(message) === asyncRecovery)) {
        changed = true;
        return [];
      }
      return [message];
    });
    if (changed) return { messages: projected };
  });
  pi.on("agent_end", ({ messages, awaitingAsyncWork }, ctx) => {
    // An attempt neither delivered nor refused stays pending for the session: OMP may still hold
    // it in a queue the extension cannot inspect, and a cancelled send cannot be told apart from
    // that, so the session makes no second attempt. A reopened session may retry it.
    // Without a pre-model gate a stale wake could not be withdrawn: wait for the
    // native job result instead of risking a request nobody asked for.
    if (!removeGate || !awaitingAsyncWork || !loop || loop.input !== operatorInput || loop.wait ||
      ctx.isIdle?.() !== true || ctx.hasPendingMessages?.() !== false || ctx.ui.getEditorText?.().trim() !== "") return;
    const goalId = eligibleGoal(ctx);
    if (!goalId) return;
    const sessionId = ctx.sessionManager.getSessionId();
    if (asyncSent?.sessionId === sessionId && asyncSent.goalId === goalId && !asyncSent.refused) return;
    const jobs = ctx.getAsyncJobSnapshot?.();
    if (!jobs?.running.length || jobs.delivery.delivering || jobs.delivery.queued || jobs.delivery.pendingJobIds.length) return;
    const last = messages.findLast(message => message.role === "assistant");
    if (typeof loop.final !== "number" || last?.timestamp !== loop.final ||
      last.stopReason !== "stop" || !messageText(last).trim()) return;
    if (!hasOpenTodos(ctx, goalId)) return;
    // Spent by a delivery receipt, or by a marker from releases that journaled the whole
    // instruction only once OMP admitted it.
    const entries = ctx.sessionManager.getEntries?.() ?? ctx.sessionManager.getBranch();
    if (entries.some(entry => {
      const details = record(entry.type === "custom" && entry.customType === asyncDeliveredType ? entry.data :
        entry.type === "custom_message" && entry.customType === asyncRecoveryType && messageText(entry) === asyncRecovery
          ? entry.details : undefined);
      return details?.sessionId === sessionId && details.goalId === goalId;
    })) return;
    const details = { sessionId, goalId, attempt: crypto.randomUUID() };
    asyncSent = { ...details, input: operatorInput, ctx };
    pi.sendMessage(
      { customType: asyncRecoveryType, content: asyncRecoveryMarker, display: false, attribution: "agent", details },
      { triggerTurn: true },
    );
  });
  // Recover from native automatic turns that stopped without advancing.
  return ({ messages, stop_hook_active }: SuperStopEvent, ctx: SuperContext): string | undefined => {
    const admission = submitted;
    submitted = undefined;
    const session = ctx.sessionManager.getSessionId();
    const goal = ctx.sessionModes?.getState().goal;
    if (!admission || admission.session !== session || goal?.status !== "active" ||
      typeof goal.objective !== "string" || ctx.hasPendingMessages?.() ||
      (ctx.mode === "tui" && !host?.enabled(ctx))) {
      previous = undefined;
      return;
    }

    // The extension event can include earlier turns. Look only after the
    // native input admitted in this run, not at tool history or reply prose.
    const start = messages.findLastIndex(message => message.timestamp === admission.timestamp && continuationKind(message) === admission.kind);
    if (start < 0) return;
    const turn = messages.slice(start + 1);
    if (turn.findLast(message => message.role === "assistant")?.stopReason !== "stop") return;
    const activity = toolActivity(turn);
    const repeated = previous?.session === session && previous.objective === goal.objective &&
      Bun.deepEquals(previous.activity, activity);
    previous = { session, objective: goal.objective, activity };
    // A recovery that does real work hands back to native scheduling. Never
    // start another recovery for the same no-progress run.
    if (admission.kind === "native" && !stop_hook_active && (activity.length === 0 || repeated)) return recovery;
  };
}
