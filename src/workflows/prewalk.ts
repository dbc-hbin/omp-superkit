import { classifyRequest } from "./request-intent";
import { superRequest } from "./super";
import type { Setting } from "@oh-my-pi/pi-coding-agent/config/registry";

interface PrewalkContext { cwd: string; agent: { kind: "main" | "sub" } }
export interface PrewalkApi {
  on(event: "session_start" | "session_switch" | "session_branch" | "session_tree" | "session_shutdown", handler: (event: unknown, ctx: PrewalkContext) => void | Promise<void>): void;
  on(event: "before_agent_start", handler: (event: { prompt: string; reason?: "prompt" | "revive" }, ctx: PrewalkContext) => void | Promise<void>): void;
}

export function registerPrewalk(pi: PrewalkApi): void {
  let scope: object | undefined;
  let controls: Array<{ setting: Setting; muted: unknown; previous?: { value: unknown; runtime: boolean } }> = [];
  const restore = () => {
    if (!scope) return;
    for (const control of controls) {
      const { setting, previous } = control;
      if (!previous) continue;
      // A later operator/extension value takes ownership; never overwrite it.
      if (setting.provenance(scope) === "runtime" && Object.is(setting.get(scope), control.muted)) {
        if (previous.runtime) setting.override(scope, previous.value);
        else setting.clearOverride(scope);
      }
      control.previous = undefined;
    }
  };
  pi.on("session_start", async (_event, ctx) => {
    if (ctx.agent.kind !== "main") return;
    restore();
    const [{ lookup }, { findScopedSettings }] = await Promise.all([
      import("@oh-my-pi/pi-coding-agent/config/registry"),
      import("@oh-my-pi/pi-coding-agent/config/settings"),
    ]);
    // api.pi.settings is global. Bind the concrete session instance while the
    // host runner's active-settings scope is available, including SDK sessions.
    scope = findScopedSettings(ctx.cwd);
    const auto = lookup("prewalk.auto");
    const enabled = lookup("prewalk.enabled");
    if (!scope || !auto || !enabled) throw new Error("OMP prewalk control requires the OMP 18.19 session settings API.");
    controls = [{ setting: auto, muted: "off" }, { setting: enabled, muted: false }];
    await Promise.resolve();
  });
  for (const event of ["session_switch", "session_branch", "session_tree", "session_shutdown"] as const) {
    pi.on(event, (_event, ctx) => {
      if (ctx.agent.kind !== "main") return;
      restore();
      return Promise.resolve();
    });
  }
  pi.on("before_agent_start", (event, ctx) => {
    if (ctx.agent.kind !== "main" || event.reason === "revive" || !scope) return;
    const { scope: intent } = classifyRequest(superRequest(event.prompt.replace(/^\s*\/goal\s+/i, "")));
    if (intent === "implementation") restore();
    else if (intent === "restricted") for (const control of controls) {
      const { setting, muted } = control;
      const value = setting.get(scope);
      if (Object.is(value, muted)) continue;
      control.previous = { value, runtime: setting.provenance(scope) === "runtime" };
      setting.override(scope, muted);
    } else return;
    // Registry listeners coalesce in a microtask; disarm/rearm before delivery.
    return Promise.resolve();
  });
}

/** Native identities only: user text and tool output must never be rewritten. */
export function adaptPrewalkNotice(customType: string, content: string): string {
  if (customType === "prewalk-plan") {
    return "Prewalk checkpoint: follow the user's current scope and the active model preset. Reuse the approved plan, existing todo and selected workflow state. For authorized implementation, plan unresolved work to the detail it needs, update todo when useful, and continue. Do not force a fresh plan, a fixed todo count, or repeated investigation. Investigation, explanation and planning requests end with their requested deliverable; a planning artifact or model handoff does not authorize implementation.";
  }
  if (customType === "prewalk-continue") {
    return "Continue only the remaining work authorized by the current request, using the existing plan, todo and workflow state. If the requested deliverable is complete, stop.";
  }
  if (customType === "prewalk-checklist") {
    return "Before finishing, follow the active model preset's verification rules. Check affected callers and the relevant tests for changes made; reuse valid evidence and report any unrun checks. Keep verification within the requested scope and preserve unrelated work.";
  }
  return content;
}
