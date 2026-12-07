import type { Setting } from "@oh-my-pi/pi-coding-agent/config/registry";
import type { ScopedSettings } from "@oh-my-pi/pi-coding-agent/config/settings";
import type { PrewalkApi } from "../workflows/prewalk";

const leaseKey = Symbol.for("omp-superkit.edit-preset-leases");
type Lease = { users: number; restore(): void };
const host = globalThis as typeof globalThis & { [leaseKey]?: WeakMap<ScopedSettings, Lease> };
// OMP can load the extension factory again while giving it the same SDK Settings.
const leases = host[leaseKey] ??= new WeakMap();

function acquire(scope: ScopedSettings, variants: Setting): () => void {
  let lease = leases.get(scope);
  if (!lease) {
    const ownValue = () => scope.overlayLayers().overrides.edit?.modelVariants;
    let previous: unknown;
    let written: Record<string, string> | undefined;
    const enforce = () => {
      const current = variants.get(scope) as Record<string, unknown>;
      const other = Object.keys(current).filter(pattern => pattern !== "" && pattern !== "gpt");
      if (current[""] === "replace" && current.gpt === "apply_patch" && other.every(pattern => current[pattern] === "")) return;
      const runtime = ownValue();
      if (!written || !Bun.deepEquals(runtime, written)) previous = runtime;
      // Mask the lower layers' selectors without adding their values to the runtime layer.
      written = { ...Object.fromEntries(other.map(pattern => [pattern, ""])), "": "replace", gpt: "apply_patch" };
      variants.override(scope, written);
    };
    enforce();
    const stop = variants.listen(scope, enforce);
    lease = {
      users: 0,
      restore() {
        stop();
        if (!written || !Bun.deepEquals(ownValue(), written)) return;
        if (previous === undefined) variants.clearOverride(scope);
        else variants.override(scope, previous);
      },
    };
    leases.set(scope, lease);
  }
  lease.users++;
  return () => {
    if (--lease.users !== 0) return;
    leases.delete(scope);
    lease.restore();
  };
}

type StartContext = { cwd: string; agent: { kind: "main" | "sub"; id?: string }; sessionManager?: object };

export function registerEditPreset(pi: PrewalkApi): void {
  let dispose: (() => void) | undefined;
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
    let release: (() => void) | undefined;
    const sync = () => {
      if (!runner || !owner || runner.isExtensionActive(owner.path)) release ??= acquire(scope, variants);
      else {
        release?.();
        release = undefined;
      }
    };
    const unsubscribe = owner ? runner?.onSuspensionChange?.(sync) : undefined;
    const cleanup = () => {
      unsubscribe?.();
      release?.();
      release = undefined;
    };
    dispose = cleanup;
    localSession?.addDisposer(cleanup);
    sync();
  };
  pi.on("session_start", start);
  pi.on("session_shutdown", () => dispose?.());
}
