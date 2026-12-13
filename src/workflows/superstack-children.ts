import type { SuperContext } from "./super";

type Registry = typeof import("@oh-my-pi/pi-coding-agent/registry/agent-registry").AgentRegistry;
type Request = { readonly id: string; readonly key: string };

// Worker threads have separate extension instances. Address the live parent by
// its OMP instance key, not by a reusable agent name or a user prompt.
const channelFor = (key: string) => new BroadcastChannel(`omp-superkit:${process.pid}:${key}`);

async function requestParent(parent: string, request: Request): Promise<boolean> {
  const channel = channelFor(parent);
  const reply = Promise.withResolvers<boolean>();
  const timer = setTimeout(() => reply.reject(new Error("Superstack parent did not answer the worker")), 3000);
  try {
    channel.onmessage = ({ data }: MessageEvent<{ key: string; enabled?: boolean }>) => {
      if (data.key === request.key && typeof data.enabled === "boolean") reply.resolve(data.enabled);
    };
    channel.postMessage(request);
    return await reply.promise;
  } finally {
    clearTimeout(timer);
    channel.close();
  }
}

export function createChildRouting(registry: Registry, nativeSkills: () => NonNullable<SuperContext["skills"]>) {
  const modes = new WeakMap<object, boolean>();
  const pending = new WeakMap<object, Map<string, boolean>>();

  function snapshot(manager: object, id: string): boolean {
    const jobs = pending.get(manager);
    const enabled = jobs?.get(id) ?? modes.get(manager) ?? false;
    jobs?.delete(id);
    return enabled;
  }

  return {
    active: (manager: object) => modes.get(manager),
    async start(ctx: SuperContext) {
      const id = ctx.agent.id;
      if (!id) return;
      const agents = registry.global();
      const ref = agents.get(id);
      const self = ref?.session;
      if (!self || self.sessionManager !== ctx.sessionManager) return;
      // Task and Eval share a ToolSession. OMP applies each child's allowlist
      // to this live catalog before recording session_init, not to picker entries.
      const tools = self.getToolByName("task")?.session ?? self.getToolByName("eval")?.session;
      if (tools?.getAgentSession?.() === self) {
        const original = Object.getOwnPropertyDescriptor(tools, "skills");
        if (original?.get) {
          const get = nativeSkills.bind(self);
          Object.defineProperty(tools, "skills", { ...original, get });
          self.addDisposer(() => {
            if (Object.getOwnPropertyDescriptor(tools, "skills")?.get === get) Object.defineProperty(tools, "skills", original);
          });
        }
      }
      if (ctx.agent.kind === "sub" && ref.parentId) {
        const parent = agents.get(ref.parentId)?.session;
        if (parent && parent.instanceKey === ref.parentSessionKey) {
          const enabled = parent.home
            ? await requestParent(parent.instanceKey, { id, key: self.instanceKey })
            : snapshot(parent.sessionManager, id);
          modes.set(ctx.sessionManager, enabled);
        }
      }
      const channel = channelFor(self.instanceKey);
      self.addDisposer(() => channel.close());
      channel.onmessage = ({ data }: MessageEvent<Request>) => {
        const child = agents.get(data.id);
        if (child?.parentSessionKey !== self.instanceKey || child.session?.instanceKey !== data.key) return;
        channel.postMessage({ key: data.key, enabled: snapshot(self.sessionManager, data.id) });
      };
    },
    sync(ctx: SuperContext, enabled: boolean) {
      const manager = ctx.sessionManager;
      const previous = modes.get(manager);
      if (previous === enabled) return;
      modes.set(manager, enabled);
      if (previous === undefined) return;
      // OMP can defer even before_subagent_spawn until after agent_end.
      // Carry the earliest mode only for jobs still running at this transition.
      const saved = pending.get(manager);
      const jobs = new Map<string, boolean>();
      for (const job of ctx.getAsyncJobSnapshot?.()?.running ?? []) {
        if (!job || typeof job !== "object" || !("ownerId" in job) || job.ownerId !== ctx.agent.id ||
          !("agentId" in job) || typeof job.agentId !== "string") continue;
        jobs.set(job.agentId, saved?.get(job.agentId) ?? previous);
      }
      pending.set(manager, jobs);
    },
  };
}
