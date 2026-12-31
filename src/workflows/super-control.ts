import { readResearchContinuation } from "./super-continuation";
import { createInterruptionGuard } from "./goal-interruption";
import { goalOwnerType, hasOpenTodos } from "./goal-evidence";
import type { SuperApi, SuperContext, SuperGoalEvent } from "./super";

const controlType = "omp-super:continuation";
const disabledFlag = "super-continuation-disabled";
type Control = { readonly sessionId: string; readonly stopped: boolean; readonly pausedGoalId?: string };
type Goal = NonNullable<SuperGoalEvent["goal"]>;

function isGoal(value: unknown): value is Goal & { id: string; objective: string; status: string } {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" &&
    "objective" in value && typeof value.objective === "string" &&
    "status" in value && typeof value.status === "string";
}

function nativeHint(ctx: SuperContext, action: "pause" | "resume"): string {
  return ctx.mode === "rpc"
    ? `Use OMP's native goal RPC command with op=${action} to manage that goal separately.`
    : `Use OMP's /goal ${action} control for that goal.`;
}

export function registerContinuationControls(pi: SuperApi, resetProgress: (fingerprint?: object) => void) {
  pi.registerFlag(disabledFlag, { description: "Disable Research continuation and background-wait recovery", type: "boolean", default: false });
  const assessGoalInterruption = createInterruptionGuard(pi);
  let sessionId: string | undefined;
  let control: Control | undefined;
  let nativeGoal: Goal | undefined;
  let ownedGoalId: string | undefined;
  let expectedObjective: string | undefined;
  let researchAuthorization: { readonly cwd: string } | undefined;

  const restoreSession = (ctx: SuperContext) => {
    const id = ctx.sessionManager.getSessionId();
    sessionId = id;
    control = undefined;
    nativeGoal = undefined;
    ownedGoalId = undefined;
    expectedObjective = undefined;
    researchAuthorization = undefined;
    const branch = ctx.sessionManager.getBranch();
    // A stop is session-wide, not tied to the leaf selected in the history tree.
    // A copied transcript can contain another session's records, which never apply here.
    for (const entry of ctx.sessionManager.getEntries?.() ?? branch) {
      if (entry.type !== "custom" || typeof entry.data !== "object" || entry.data === null ||
        !("sessionId" in entry.data) || entry.data.sessionId !== id) continue;
      if (entry.customType === controlType && "stopped" in entry.data && typeof entry.data.stopped === "boolean") {
        const pausedGoalId = "pausedGoalId" in entry.data && typeof entry.data.pausedGoalId === "string" ? entry.data.pausedGoalId : undefined;
        control = { sessionId: id, stopped: entry.data.stopped, pausedGoalId };
      }
      if (entry.customType === goalOwnerType && "goalId" in entry.data && typeof entry.data.goalId === "string") {
        ownedGoalId = entry.data.goalId;
      }
    }
    const mode = branch.findLast(entry => entry.type === "mode_change");
    if ((mode?.mode === "goal" || mode?.mode === "goal_paused") && typeof mode.data === "object" &&
      mode.data !== null && "goal" in mode.data && isGoal(mode.data.goal)) nativeGoal = mode.data.goal;
  };
  const syncSession = (ctx: SuperContext) => {
    if (sessionId !== ctx.sessionManager.getSessionId()) restoreSession(ctx);
  };

  pi.on("goal_updated", (event, ctx) => {
    syncSession(ctx);
    nativeGoal = event.goal ?? undefined;
    if (ctx.agent.kind !== "main" || !expectedObjective || !isGoal(nativeGoal) ||
      nativeGoal.status !== "active" || nativeGoal.objective !== expectedObjective) return;
    expectedObjective = undefined;
    ownedGoalId = nativeGoal.id;
    pi.appendEntry(goalOwnerType, { sessionId: ctx.sessionManager.getSessionId(), goalId: ownedGoalId });
  });

  const activeOwnedGoalId = (ctx: SuperContext): string | undefined => {
    syncSession(ctx);
    if (isGoal(nativeGoal) && nativeGoal.id === ownedGoalId && nativeGoal.status === "active") {
      const goal = ctx.sessionModes?.getState().goal;
      if (goal?.status === "active" && goal.objective === nativeGoal.objective) return ownedGoalId;
    }
  };

  // Direct goal controls and host interrupts never enter model tool dispatch.
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName === "goal" && event.input.op === "complete") {
      if (ctx.agent.kind !== "main" || pi.getFlag("super-disabled")) return;
      const id = activeOwnedGoalId(ctx);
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
    syncSession(ctx);
    const id = ctx.sessionManager.getSessionId();
    const goal = nativeGoal;
    if (ask && goal?.status !== "active") return;
    if (!isGoal(goal) || goal.status !== "active" || ctx.agent.kind !== "main")
      return { block: true, reason: "No active main-session goal available for this interruption." };
    const refusal = await assessGoalInterruption(ctx, goal, ask ? "ask" : "pause", ask ? event.input.html : undefined);
    if (refusal) return { block: true, reason: refusal };
    if (ctx.sessionManager.getSessionId() !== id || sessionId !== id || nativeGoal?.id !== goal.id ||
      nativeGoal.objective !== goal.objective || nativeGoal.status !== "active") {
      return { block: true, reason: "The assessed goal is no longer current." };
    }
  });

  const save = async (ctx: SuperContext, next: Control) => {
    pi.appendEntry(controlType, next);
    control = next;
    resetProgress();
    await ctx.sessionManager.ensureOnDisk?.();
  };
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
      if (args.trim()) {
        ctx.ui.notify(`/${command} takes no arguments.`, "warning");
        return;
      }
      syncSession(ctx);
      const stop = command === "stop-continuation";
      if (stop) researchAuthorization = undefined;
      else if (pi.getFlag(disabledFlag)) {
        ctx.ui.notify(`SUPER continuation is disabled by --${disabledFlag}; no work was resumed.`, "warning");
        return;
      }
      const id = ctx.sessionManager.getSessionId();
      const current = () => sessionId === id && id === ctx.sessionManager.getSessionId();
      // A stop persists even if OMP cannot pause. Resume requires a confirmed pause by this session.
      if (stop && !control?.stopped) await save(ctx, { sessionId: id, stopped: true });
      if (stop && !current()) return;
      const goal = nativeGoal;
      const modes = ctx.sessionModes;
      const hostGoal = modes?.getState().goal;
      const from = stop ? "active" : "paused";
      if (modes && isGoal(goal) && goal.status === from && goal.id === (stop ? ownedGoalId : control?.pausedGoalId) &&
        hostGoal?.status === from && hostGoal.objective === goal.objective) {
        const action = stop ? "pause" : "resume";
        const result = await modes.set({ mode: "goal", action });
        if (!current()) return;
        if (!result.ok || !result.changed || result.state.goal.status !== (stop ? "paused" : "active") || result.state.goal.objective !== goal.objective) {
          const detail = result.ok ? `OMP did not confirm the ${action}.` : result.message;
          const state = stop ? "stopped for this session" : "remains stopped";
          ctx.ui.notify(`SUPER continuation ${state}; native goal ${action} not confirmed: ${detail} ${nativeHint(ctx, action)}`, "warning");
          return;
        }
        await save(ctx, stop ? { sessionId: id, stopped: true, pausedGoalId: goal.id } : { sessionId: id, stopped: false });
        ctx.ui.notify(stop ? "SUPER continuation stopped for this session and its native goal was paused. Work and artifacts were kept."
          : "This session's native goal resumed. OMP controls its scheduling.", "info");
        return;
      }
      const active = hostGoal?.status === "active" || goal?.status === "active";
      if (stop) {
        if (active) ctx.ui.notify(`SUPER continuation stopped for this session; the native goal was not paused. ${nativeHint(ctx, "pause")}`, "warning");
        else ctx.ui.notify("SUPER continuation stopped for this session. Work and artifacts were kept.", "info");
        return;
      }
      if (active) {
        if (control?.stopped) await save(ctx, { sessionId: id, stopped: false });
        ctx.ui.notify("The active native goal was unchanged and no SUPER turn was queued.", "info");
        return;
      }
      if (researchAuthorization?.cwd === ctx.cwd && !control?.stopped) {
        ctx.ui.notify("SUPER Research continuation is already authorized for this branch.", "info");
        return;
      }
      const work = read(ctx);
      if (work === null) return;
      const authorization = work && { cwd: ctx.cwd };
      researchAuthorization = authorization;
      if (control?.stopped) await save(ctx, { sessionId: id, stopped: false });
      if (!current() || control?.stopped || researchAuthorization !== authorization) return;
      if (!work) {
        const guidance = goal?.status === "paused" || hostGoal?.status === "paused" ? ` ${nativeHint(ctx, "resume")}` : "";
        ctx.ui.notify(`No eligible work was queued.${guidance}`, "info");
        return;
      }
      resetProgress(work.fingerprint);
      pi.sendUserMessage(work.reason);
      ctx.ui.notify("Requested resumption of this session's SUPER work.", "info");
    },
  });

  return {
    authorizeDisk(ctx: SuperContext) {
      syncSession(ctx);
      if (!control?.stopped) researchAuthorization = { cwd: ctx.cwd };
    },
    clearDisk(ctx: SuperContext) {
      syncSession(ctx);
      researchAuthorization = undefined;
    },
    readAuthorizedDisk(ctx: SuperContext) {
      syncSession(ctx);
      if (researchAuthorization?.cwd === ctx.cwd) return read(ctx);
    },
    restore(ctx: SuperContext, event: "session_start" | "session_switch" | "session_branch" | "session_tree") {
      // A tree move changes the transcript leaf, not OMP's live goal. The
      // selected branch may predate that goal or contain an obsolete one.
      if (event === "session_tree") {
        syncSession(ctx);
        researchAuthorization = undefined;
      } else restoreSession(ctx);
    },
    isEnabled: () => !pi.getFlag(disabledFlag),
    isStopped(ctx: SuperContext): boolean {
      syncSession(ctx);
      return control?.stopped === true;
    },
    activeOwnedGoalId,
    handleExistingGoal(ctx: SuperContext): boolean {
      syncSession(ctx);
      const status = nativeGoal?.status;
      const host = ctx.sessionModes?.getState().goal.status;
      if ((host ?? status) === "paused" && status !== "budget-limited") {
        ctx.ui.notify(`SUPER is enabled, but the current goal is paused. ${nativeHint(ctx, "resume")}`, "info");
      }
      return host === "active" || host === "paused" || (status !== undefined && status !== "complete" && status !== "dropped");
    },
    expectGoal(ctx: SuperContext, objective: string | undefined) {
      syncSession(ctx);
      expectedObjective = objective;
    },
  };
}
