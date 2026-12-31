import { isDeepStrictEqual } from "node:util";
import { continuationIntent, readResearchContinuation } from "./super-continuation";
import { createInterruptionGuard } from "./goal-interruption";
import { branchView, goalOwnerType, hasOpenTodos, isRecord, sessionView } from "./goal-evidence";
import type { SuperApi, SuperContext, SuperGoalEvent, SuperSessionEntry } from "./super";

const controlType = "omp-super:continuation";
const disabledFlag = "super-continuation-disabled";
const sessionStop = Symbol("session stop");
type Control = { readonly sessionId: string; readonly stopped: boolean; readonly pausedGoalId?: string };
type Goal = NonNullable<SuperGoalEvent["goal"]>;
type ResumeInput = { readonly text: "/goal resume" } | { readonly handled: true };
type LiveSession = {
  goal?: Goal;
  ownedGoalId?: string;
  expectedObjective?: string;
  pendingStop?: typeof sessionStop | string;
  pendingResume?: { readonly id: string; readonly objective: string; requested: boolean };
  // Revoking a grant also retires its checkpoint and automatic-turn budget.
  research?: { readonly cwd: string; turns: number; checkpoint?: object };
};

function isGoal(value: unknown): value is Goal & { id: string; objective: string; status: string } {
  return isRecord(value) && typeof value.id === "string" &&
    typeof value.objective === "string" && typeof value.status === "string";
}

function nativeHint(ctx: SuperContext, action: "pause" | "resume"): string {
  return ctx.mode === "rpc"
    ? `Use OMP's native goal RPC command with op=${action} to manage that goal separately.`
    : `Use OMP's /goal ${action} control for that goal.`;
}

function unchangedActiveGoal(ctx: SuperContext) {
  ctx.ui.notify("The active native goal was unchanged and no SUPER turn was queued.", "info");
  return { handled: true } as const;
}

export function registerContinuationControls(pi: SuperApi, arm: () => void) {
  pi.registerFlag(disabledFlag, { description: "Disable Research continuation and background-wait recovery", type: "boolean", default: false });
  const assessGoalInterruption = createInterruptionGuard(pi);
  let control: Control | undefined;
  let live: LiveSession = {};

  const syncSession = (ctx: SuperContext, restored?: readonly SuperSessionEntry[]) => {
    const id = ctx.sessionManager.getSessionId();
    if (!restored && control?.sessionId === id) return control;
    control = { sessionId: id, stopped: false };
    live = {};
    const branch = restored ?? branchView(ctx);
    // A stop is session-wide, not tied to the leaf selected in the history tree.
    // A copied transcript can contain another session's records, which never apply here.
    for (const { type, customType, data } of sessionView(ctx, branch)) {
      if (type !== "custom" || !isRecord(data) || data.sessionId !== id) continue;
      if (customType === controlType && typeof data.stopped === "boolean") {
        const pausedGoalId = typeof data.pausedGoalId === "string" ? data.pausedGoalId : undefined;
        control = { sessionId: id, stopped: data.stopped, pausedGoalId };
      } else if (customType === goalOwnerType && typeof data.goalId === "string") {
        live.ownedGoalId = data.goalId;
      }
    }
    const mode = branch.findLast(entry => entry.type === "mode_change");
    if ((mode?.mode === "goal" || mode?.mode === "goal_paused") && isRecord(mode.data) && isGoal(mode.data.goal)) live.goal = mode.data.goal;
    return control;
  };

  const currentSession = (ctx: SuperContext, sessionId: string) =>
    ctx.sessionManager.getSessionId() === sessionId && control?.sessionId === sessionId;
  const sameActiveGoal = (goal: { readonly id: string; readonly objective: string }) =>
    live.goal?.status === "active" && live.goal.id === goal.id && live.goal.objective === goal.objective;
  const canContinue = (ctx: SuperContext) => {
    const { stopped } = syncSession(ctx);
    return live.pendingStop !== sessionStop && !stopped && !pi.getFlag(disabledFlag);
  };

  pi.on("goal_updated", ({ goal }, ctx) => {
    const { sessionId } = syncSession(ctx);
    live.goal = goal ?? undefined;
    if (typeof live.pendingStop === "string" &&
      (goal?.id !== live.pendingStop || goal.status !== "active")) live.pendingStop = undefined;
    if (live.pendingResume && !sameActiveGoal(live.pendingResume)) live.pendingResume = undefined;
    if (ctx.agent.kind !== "main" || !live.expectedObjective || !isGoal(goal) ||
      goal.status !== "active" || goal.objective !== live.expectedObjective) return;
    live.expectedObjective = undefined;
    live.ownedGoalId = goal.id;
    pi.appendEntry(goalOwnerType, { sessionId, goalId: goal.id });
  });

  // Mode state has no ID. Only pair it with the native event when both agree.
  const nativeState = (ctx: SuperContext) => {
    const observed = live.goal;
    const modes = ctx.sessionModes;
    const state = modes?.getState();
    const host = state?.goal;
    const goal = isGoal(observed) && host?.status === observed.status && host.objective === observed.objective
      ? observed : undefined;
    const activeId = goal?.status === "active" && goal.id === live.ownedGoalId ? goal.id : undefined;
    return { modes, state, host, observed, goal, activeId };
  };

  // Direct goal controls and host interrupts never enter model tool dispatch.
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName === "goal" && event.input.op === "complete") {
      if (ctx.agent.kind !== "main" || pi.getFlag("super-disabled")) return;
      syncSession(ctx);
      const { activeId: id } = nativeState(ctx);
      if (!id) return;
      // A running job may be detached or operator-owned. Only pending delivery
      // establishes that the session still has a result to receive.
      const delivery = ctx.getAsyncJobSnapshot?.()?.delivery;
      if (ctx.hasPendingMessages?.() || delivery?.queued || delivery?.delivering || delivery?.pendingJobIds.length)
        return { block: true, reason: "SUPER goal still active. Process pending input or results before completing it." };
      if (hasOpenTodos(ctx, id, "completion"))
        return { block: true, reason: "SUPER goal still active. Review the open TODOs against the latest scope. Finish and verify remaining work; report blockers instead of marking unfinished items done." };
      return;
    }
    const ask = event.toolName === "ask";
    if (!ask && !(event.toolName === "goal" && event.input.op === "pause")) return;
    const { sessionId } = syncSession(ctx);
    const goal = live.goal;
    if (ask && goal?.status !== "active") return;
    if (!isGoal(goal) || goal.status !== "active" || ctx.agent.kind !== "main")
      return { block: true, reason: "No active main-session goal available for this interruption." };
    const refusal = await assessGoalInterruption(ctx, goal, ask ? "ask" : "pause", ask ? event.input.html : undefined);
    if (refusal) return { block: true, reason: refusal };
    if (!currentSession(ctx, sessionId) || !sameActiveGoal(goal)) {
      return { block: true, reason: "The assessed goal is no longer current." };
    }
  });

  const save = async (ctx: SuperContext, next: Control) => {
    pi.appendEntry(controlType, next);
    control = next;
    if (next.stopped) live.pendingStop = undefined;
    await ctx.sessionManager.ensureOnDisk?.();
  };
  const resumeSuper = (ctx: SuperContext) => {
    live.pendingStop = undefined;
    live.research = undefined;
    arm();
    if (control?.stopped) return save(ctx, { sessionId: control.sessionId, stopped: false });
  };
  const resumeWarning = (source: "super" | "continuation") => {
    if (source === "super" && pi.getFlag("super-disabled")) return "SUPER is disabled. No goal was resumed.";
    if ((source === "continuation" || control?.stopped) && pi.getFlag(disabledFlag))
      return `SUPER continuation is disabled by --${disabledFlag}; no work was resumed.`;
  };
  // Withdrawing intent cannot settle a native transition. Only the host can do that.
  const resumeHandled = (ctx: SuperContext, source: "super" | "continuation") => {
    const warning = resumeWarning(source);
    if (warning) ctx.ui.notify(warning, "warning");
    else if (live.pendingResume && live.goal?.status === "active") live.pendingResume.requested = true;
    else return false;
    return true;
  };
  // goal_updated is provisional: OMP can still roll back if enabling the goal tool fails.
  pi.on("mode_changed", ({ state, previous }, ctx) => {
    syncSession(ctx);
    const resume = live.pendingResume;
    live.pendingResume = undefined;
    if (!resume?.requested || ctx.agent.kind !== "main" || resumeWarning("super")) return;
    if (previous && (previous.goal.status !== "paused" || previous.goal.objective !== resume.objective)) return;
    if (live.goal?.status === "active" && live.goal.id === resume.id &&
      state.goal.status === "active" && state.goal.objective === resume.objective) return resumeSuper(ctx);
  });
  const read = (ctx: SuperContext) => {
    try {
      return readResearchContinuation(ctx.cwd, ctx.sessionManager.getSessionId());
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      ctx.ui.notify(`SUPER continuation: state could not be read: ${error.message}`, "warning");
      return null;
    }
  };
  for (const command of ["stop-continuation", "resume-continuation"] as const) pi.registerCommand(command, {
    description: command === "stop-continuation"
      ? "Stop automatic SUPER continuation in this session without discarding its work"
      : "Explicitly resume eligible SUPER work owned by this session",
    handler: async (args, ctx) => {
      if (ctx.agent.kind !== "main") return;
      if (args.trim()) return ctx.ui.notify(`/${command} takes no arguments.`, "warning");
      const { sessionId, stopped } = syncSession(ctx);
      const stop = command === "stop-continuation";
      if (stop) {
        if (live.pendingResume) live.pendingResume.requested = false;
        live.research = undefined;
        // A stop persists even if OMP cannot pause. Resume requires a confirmed pause by this session.
        if (!stopped) {
          await save(ctx, { sessionId, stopped: true });
          if (!currentSession(ctx, sessionId)) return;
        }
      } else {
        if (resumeHandled(ctx, "continuation")) return;
        live.pendingStop = undefined;
      }
      const { modes, host, observed, goal } = nativeState(ctx);
      const from = stop ? "active" : "paused";
      if (modes && goal?.status === from && goal.id === (stop ? live.ownedGoalId : control?.pausedGoalId)) {
        const action = stop ? "pause" : "resume";
        const result = await modes.set({ mode: "goal", action });
        if (!currentSession(ctx, sessionId)) return;
        if (!result.ok || !result.changed || result.state.goal.status !== (stop ? "paused" : "active") || result.state.goal.objective !== goal.objective) {
          const detail = result.ok ? `OMP did not confirm the ${action}.` : result.message;
          const state = stop ? "stopped for this session" : "remains stopped";
          return ctx.ui.notify(`SUPER continuation ${state}; native goal ${action} not confirmed: ${detail} ${nativeHint(ctx, action)}`, "warning");
        }
        await save(ctx, stop ? { sessionId, stopped: true, pausedGoalId: goal.id } : { sessionId, stopped: false });
        return ctx.ui.notify(stop ? "SUPER continuation stopped for this session and its native goal was paused. Work and artifacts were kept."
          : "This session's native goal resumed. OMP controls its scheduling.", "info");
      }
      const active = host?.status === "active" || observed?.status === "active";
      if (stop) {
        if (active) return ctx.ui.notify(`SUPER continuation stopped for this session; the native goal was not paused. ${nativeHint(ctx, "pause")}`, "warning");
        return ctx.ui.notify("SUPER continuation stopped for this session. Work and artifacts were kept.", "info");
      }
      let work: ReturnType<typeof read>;
      if (!active) {
        if (live.research?.cwd === ctx.cwd && !control?.stopped)
          return ctx.ui.notify("SUPER Research continuation is already authorized for this branch.", "info");
        work = read(ctx);
        if (work === null) return;
        live.research = work && { cwd: ctx.cwd, turns: 0, checkpoint: work.fingerprint };
      }
      const authorization = live.research;
      if (control?.stopped) await save(ctx, { sessionId, stopped: false });
      if (active) return void unchangedActiveGoal(ctx);
      if (!currentSession(ctx, sessionId) || control?.stopped || live.research !== authorization) return;
      if (!work) {
        const guidance = observed?.status === "paused" || host?.status === "paused" ? ` ${nativeHint(ctx, "resume")}` : "";
        return ctx.ui.notify(`No eligible work was queued.${guidance}`, "info");
      }
      pi.sendUserMessage(work.reason);
      ctx.ui.notify("Requested resumption of this session's SUPER work.", "info");
    },
  });

  return {
    selectResearch(ctx: SuperContext, enabled: boolean) {
      const { stopped } = syncSession(ctx);
      live.research = !stopped && enabled ? { cwd: ctx.cwd, turns: 0 } : undefined;
    },
    renewTurns() {
      if (live.research) live.research.turns = 0;
    },
    nextResearch(ctx: SuperContext) {
      const { research } = live;
      if (research?.cwd !== ctx.cwd || research.turns >= 8) return;
      const work = read(ctx);
      if (!work || isDeepStrictEqual(work.fingerprint, research.checkpoint)) return;
      research.checkpoint = work.fingerprint;
      research.turns++;
      return work.reason;
    },
    restore(ctx: SuperContext, branch?: readonly SuperSessionEntry[]) {
      syncSession(ctx, branch);
      live.research = undefined;
    },
    canContinue,
    isStopped(ctx: SuperContext): boolean {
      return syncSession(ctx).stopped;
    },
    recoveryGoalId(ctx: SuperContext) {
      if (!canContinue(ctx)) return;
      const { state, activeId } = nativeState(ctx);
      if (state?.plan?.status === "inactive" && state.loop?.status === "inactive" && activeId !== live.pendingStop) return activeId;
    },
    input(ctx: SuperContext, command: string, interactive: boolean): ResumeInput | Promise<ResumeInput> | undefined {
      syncSession(ctx);
      if (!interactive || !/^\/super[ \t]+resume$/i.test(command)) {
        // Inspections can be queued before a native resume commits. A new task supersedes it.
        const intent = continuationIntent(command);
        if (live.pendingResume && intent !== "status" && !/^\/(?:goal[:\s]\s*show|extensions|status)$/i.test(command)) live.pendingResume.requested = false;
        if (ctx.isIdle?.() && intent !== "continue" && !/^\/(?:stop|resume)-continuation\b/i.test(command)) live.research = undefined;
        if (!interactive) return;
        if (/^\/stop-continuation$/i.test(command)) live.pendingStop = sessionStop;
        else if (/^\/resume-continuation$/i.test(command)) live.pendingStop = undefined;
        else if (live.pendingStop !== sessionStop && /^\/goal[:\s]\s*pause$/i.test(command)) live.pendingStop = nativeState(ctx).activeId ?? live.pendingStop;
        else if (live.pendingStop !== sessionStop && /^\/goal[:\s]\s*resume$/i.test(command)) live.pendingStop = undefined;
        return;
      }
      live.expectedObjective = undefined;
      const { host, observed, goal } = nativeState(ctx);
      const status = host?.status ?? observed?.status;
      if (resumeHandled(ctx, "super")) return { handled: true };
      if (status !== "paused" && !(status === "active" && control?.stopped)) {
        if (status === "active") live.pendingStop = undefined;
        ctx.ui.notify(status === "active" ? "The current goal is already active." : "There is no paused goal to resume.", "info");
      } else if (control?.stopped && (!goal || goal.id !== (control.pausedGoalId ?? live.ownedGoalId))) {
        ctx.ui.notify("The current goal is not the one SUPER stopped. No goal was resumed.", "warning");
      } else if (status === "active") {
        // A refused pause left this goal active. Never enqueue a command that could later select Research.
        return Promise.resolve(resumeSuper(ctx)).then(() => unchangedActiveGoal(ctx));
      } else {
        // Only the native TUI command schedules a turn. Resuming does not transfer goal ownership.
        if (ctx.isIdle?.()) live.research = undefined;
        const paused = host ? goal : observed;
        if (isGoal(paused)) live.pendingResume = { id: paused.id, objective: paused.objective, requested: true };
        return { text: "/goal resume" };
      }
      return { handled: true };
    },
    startGoal(ctx: SuperContext, objective: string) {
      const status = live.goal?.status;
      const host = ctx.sessionModes?.getState().goal.status;
      if ((host ?? status) === "paused") {
        ctx.ui.notify("SUPER is enabled, but the current goal is paused. Use /super resume to continue.", "info");
      }
      if (host === "active" || host === "paused" || (status !== undefined && status !== "complete" && status !== "dropped")) return;
      live.expectedObjective = objective.trim();
      return { text: `/goal ${objective}` };
    },
    resetGoalInput(ctx: SuperContext) {
      live.expectedObjective = undefined;
      return syncSession(ctx).stopped;
    },
  };
}
