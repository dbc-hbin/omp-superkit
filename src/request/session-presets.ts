import type { Setting } from "@oh-my-pi/pi-coding-agent/config/registry";
import type { ScopedSettings } from "@oh-my-pi/pi-coding-agent/config/settings";
import { providerOwnsPrompt } from "../../prompts/models/model-routing.js";
import type { PrewalkApi } from "../workflows/prewalk";

const leaseKey = Symbol.for("omp-superkit.session-preset-leases");
// OMP can load multiple extension factories against the same SDK settings.
type SessionSelection = { readonly name: string; readonly excluded: boolean; readonly ratchet: Setting | undefined };
type Lease = { users: Map<symbol, SessionSelection>; enforce(): void; stop(): void };
const host = globalThis as typeof globalThis & { [leaseKey]?: WeakMap<ScopedSettings, Lease> };
const leases = host[leaseKey] ??= new WeakMap();

function updatePresets(scope: ScopedSettings, variants: Setting, user: symbol, selection?: SessionSelection) {
  let lease = leases.get(scope);
  const current = lease?.users.get(user);
  if (current?.name === selection?.name && current?.excluded === selection?.excluded && current?.ratchet === selection?.ratchet) return;
  if (!lease) {
    const users = new Map<symbol, SessionSelection>();
    let enabledByUs: Setting | undefined;
    let previous: Record<string, string> | undefined;
    let written: Record<string, string> | undefined;
    const enforce = () => {
      const runtime = scope.overlayLayers().overrides.edit?.modelVariants;
      if (!written || !Bun.deepEquals(runtime, written)) previous = runtime;
      const selectors = new Set<string>();
      const native: string[] = [];
      let ratchet: Setting | undefined;
      for (const { name, excluded, ratchet: setting } of users.values()) {
        ratchet ??= setting;
        if (excluded) native.push(name.toLowerCase());
        else selectors.add(name);
      }
      // Never shadow an explicit opt-out, or clear another session's override.
      if (ratchet?.provenance(scope) === "default" && ratchet.get(scope) === false) {
        ratchet.override(scope, true);
        enabledByUs = ratchet;
      } else if (!ratchet && enabledByUs) {
        if (enabledByUs.provenance(scope) === "runtime" && enabledByUs.get(scope) === true) enabledByUs.clearOverride(scope);
        enabledByUs = undefined;
      }
      // OMP treats even a full selector as a case-insensitive substring. Never
      // install a shared override that would also select a native session.
      for (const name of selectors) {
        if (native.some(selector => selector.includes(name.toLowerCase()))) selectors.delete(name);
      }
      if (!selectors.size) {
        if (!written) return;
        written = undefined;
        if (runtime === previous) return;
        if (previous === undefined) variants.clearOverride(scope);
        else variants.override(scope, previous);
        return;
      }
      if (native.length) {
        written = { ...previous };
        for (const name of selectors) written[name] = /gpt/i.test(name) ? "apply_patch" : "replace";
      } else {
        const current = variants.get(scope) as Record<string, unknown>;
        const other = Object.keys(current).filter(pattern => pattern !== "" && pattern !== "gpt");
        // Mask the lower layers' selectors without copying them into the runtime layer.
        written = { ...Object.fromEntries(other.map(pattern => [pattern, ""])), "": "replace", gpt: "apply_patch" };
      }
      if (!Bun.deepEquals(runtime, written)) variants.override(scope, written);
    };
    lease = { users, enforce, stop: variants.listen(scope, enforce) };
    leases.set(scope, lease);
  }
  if (selection) lease.users.set(user, selection);
  else lease.users.delete(user);
  if (!lease.users.size) {
    leases.delete(scope);
    lease.stop();
  }
  lease.enforce();
}

type ModelContext = { model?: { id: string; provider?: string } };
type StartContext = ModelContext & { cwd: string; agent: { kind: "main" | "sub"; id?: string }; sessionManager?: object };
type PresetApi = PrewalkApi & {
  getActiveTools(): readonly string[];
  setActiveTools?(names: string[]): Promise<void>;
};

export function registerSessionPresets(pi: PresetApi, discoveryTool: string | undefined): void {
  let dispose: (() => void) | undefined;
  let syncModel: ((ctx: ModelContext) => Promise<void>) | undefined;
  const start = async (_event: unknown, ctx: StartContext) => {
    dispose?.();
    const [{ lookup }, { findScopedSettings }, { AgentRegistry }] = await Promise.all([
      import("@oh-my-pi/pi-coding-agent/config/registry"),
      import("@oh-my-pi/pi-coding-agent/config/settings"),
      import("@oh-my-pi/pi-coding-agent/registry/agent-registry"),
    ]);
    const scope = findScopedSettings(ctx.cwd);
    const variants = lookup("edit.modelVariants");
    if (!scope || !variants) throw new Error("Superkit's edit preset requires OMP's scoped edit.modelVariants setting.");
    const session = ctx.agent.id ? AgentRegistry.global().get(ctx.agent.id)?.session : undefined;
    const localSession = session?.settings === scope && session.sessionManager === ctx.sessionManager ? session : undefined;
    const runner = localSession?.extensionRunner;
    // Match this factory's actual registration, even if another source uses the same command names.
    const owner = runner?.getLoadedExtensions?.().find(extension => extension.handlers.get("session_start")?.includes(start));
    const user = Symbol();
    let removed = false;
    let pending: Promise<void> | undefined;
    const active = () => !runner || !owner || runner.isExtensionActive(owner.path);
    const syncTools = async (excluded: boolean) => {
      if (!discoveryTool || !pi.setActiveTools || !active() || (!excluded && !removed)) return;
      const names = pi.getActiveTools();
      if (excluded) {
        if (!names.includes(discoveryTool)) return;
        await pi.setActiveTools(names.filter(name => name !== discoveryTool));
      } else if (!names.includes(discoveryTool)) {
        await pi.setActiveTools([...names, discoveryTool]);
      }
      removed = excluded;
    };
    const sync = ({ model }: ModelContext): Promise<void> => {
      const excluded = !!model && providerOwnsPrompt(model);
      const name = model ? model.provider + "/" + model.id : "";
      updatePresets(scope, variants, user, active() ? {
        name, excluded, ratchet: pi.getActiveTools().includes("eval") ? lookup("ratchet.enabled") : undefined,
      } : undefined);
      // model_changed is synchronous. Serialize tool selections and let the next
      // before_agent_start await them before OMP commits its prompt and tools.
      const update = pending ? pending.then(() => syncModel === sync ? syncTools(excluded) : undefined) : syncTools(excluded);
      pending = update;
      return update.finally(() => {
        if (pending === update) pending = undefined;
      });
    };
    const refresh = () => {
      void sync(localSession ?? ctx).catch(error => console.error("Superkit tool selection failed:", error));
    };
    const unsubscribe = owner ? runner?.onSuspensionChange?.(refresh) : undefined;
    const unsubscribeModel = localSession?.subscribe?.(event => {
      if (event.type === "model_changed") refresh();
    });
    const cleanup = () => {
      unsubscribe?.();
      unsubscribeModel?.();
      if (syncModel === sync) syncModel = undefined;
      updatePresets(scope, variants, user);
    };
    dispose = cleanup;
    syncModel = sync;
    localSession?.addDisposer(cleanup);
    await sync(ctx);
  };
  pi.on("session_start", start);
  pi.on("before_agent_start", (_event, ctx: StartContext) => syncModel?.(ctx));
  pi.on("session_shutdown", () => dispose?.());
}
