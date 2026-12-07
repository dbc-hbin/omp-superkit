import { strict as assert } from "node:assert";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import type { ScopedSettings } from "@oh-my-pi/pi-coding-agent/config/settings";

interface Session {
  extensionRunner: {
    isExtensionActive(path: string): boolean;
    getExtensionPaths(): string[];
    onSuspensionChange(listener: () => void): () => void;
  };
  dispose(): Promise<void>;
}
interface LifecycleApi {
  pi: {
    Settings: { isolated(overrides: Record<string, unknown>): ScopedSettings };
    SessionManager: { inMemory(cwd: string): unknown };
    createAgentSession(options: Record<string, unknown>): Promise<{ session: Session }>;
  };
  on(event: "session_start", handler: (event: unknown, ctx: { cwd: string; model: object; modelRegistry: object }) => Promise<void>): void;
}

const packageRoot = fileURLToPath(new URL("../../", import.meta.url));
const entry = fileURLToPath(new URL("../../index.ts", import.meta.url));

export default async function editPresetLifecycle(pi: LifecycleApi): Promise<void> {
  const base = process.env.OMP_EDIT_PRESET_LIFECYCLE_BASE;
  if (!base || new URL(base).hostname !== "127.0.0.1") throw new Error("Lifecycle probe requires its loopback server");
  pi.on("session_start", async (_event, { cwd, model, modelRegistry }) => {
    const sessions = new Set<Session>();
    try {
      const [{ lookup }, { initializeExtensions }] = await Promise.all([
        import("@oh-my-pi/pi-coding-agent/config/registry"),
        import("@oh-my-pi/pi-coding-agent/modes/runtime-init"),
      ]);
      const variants = lookup("edit.modelVariants");
      const disabled = lookup("disabledExtensions");
      assert(variants && disabled);
      const shared = pi.pi.Settings.isolated({
        extensions: [packageRoot], startup: { checkUpdate: false },
        prewalk: { auto: "off", enabled: false },
      });
      const before = { gpt: "replace", claude: "patch" };
      const own = () => shared.overlayLayers().overrides.edit?.modelVariants;
      let serial = 0;
      async function open(discovery: boolean, useSuperkit = true) {
        const { session } = await pi.pi.createAgentSession({
          agentId: `edit-lifecycle-probe-${++serial}`, cwd, settings: shared, bindProcessState: false, model, modelRegistry,
          sessionManager: pi.pi.SessionManager.inMemory(cwd), disableExtensionDiscovery: !discovery,
          additionalExtensionPaths: !discovery && useSuperkit ? [packageRoot] : [],
        });
        sessions.add(session);
        const errors: unknown[] = [];
        await initializeExtensions(session, {
          reportSendError: (_action, error) => { throw error; },
          reportRuntimeError: error => { errors.push(error); },
        });
        assert.deepEqual(errors, []);
        return session;
      }
      async function close(session: Session) {
        await session.dispose();
        sessions.delete(session);
      }

      variants.override(shared, before);
      const governed = await open(true);
      const runner = governed.extensionRunner;
      const path = runner.getExtensionPaths().find(path => path === entry);
      assert(path, "Superkit must be discovered as a governed extension");
      assert.deepEqual(own(), { gpt: "apply_patch", claude: "", "": "replace" });
      async function toggle(active: boolean) {
        const changed = Promise.withResolvers<void>();
        const stop = runner.onSuspensionChange(() => {
          if (runner.isExtensionActive(path) === active) changed.resolve();
        });
        const timer = setTimeout(() => changed.reject(new Error(`Superkit did not become ${active ? "active" : "suspended"}`)), 3_000);
        try {
          disabled.override(shared, active ? [] : [`extension-module:${basename(packageRoot)}`]);
          await changed.promise;
        } finally {
          clearTimeout(timer);
          stop();
        }
      }
      await toggle(false);
      assert.deepEqual(own(), before, "live suspension must restore the previous runtime layer");
      const updated = { gpt: "sloppy" };
      variants.override(shared, updated);
      await Promise.resolve();
      assert.deepEqual(own(), updated, "a suspended preset must not keep enforcing its old rules");
      await toggle(true);
      assert.deepEqual(own(), { gpt: "apply_patch", "": "replace" }, "resume must reacquire the preset");
      await close(governed);
      assert.deepEqual(own(), updated, "closing the resumed extension must restore the new preference");

      const first = await open(false);
      const second = await open(false);
      await close(first);
      assert.deepEqual(own(), { gpt: "apply_patch", "": "replace" }, "the remaining session still owns the preset");
      const latest = { gpt: "patch", gemini: "hashline" };
      variants.override(shared, latest);
      await Promise.resolve();
      assert.deepEqual(own(), { gpt: "apply_patch", gemini: "", "": "replace" }, "the active preset must still win");
      await close(second);
      const native = await open(false, false);
      assert.deepEqual(own(), latest, "an SDK session without Superkit must see the operator's latest runtime values");
      await close(native);

      variants.clearOverride(shared);
      const last = await open(false);
      await close(last);
      assert.equal(own(), undefined, "cleanup must not turn lower-layer settings into a runtime override");
      await fetch(`${base}/result`, { method: "POST", body: JSON.stringify({ scenarios: ["live suspension and resume", "shared SDK settings restored"] }) });
    } catch (error) {
      await fetch(`${base}/result`, { method: "POST", body: JSON.stringify({ error: error instanceof Error ? error.stack : String(error) }) });
    } finally {
      for (const session of sessions) await session.dispose();
    }
  });
}
