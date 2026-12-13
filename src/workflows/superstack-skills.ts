import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import type { SuperApi, SuperContext } from "./super";
import { createChildRouting } from "./superstack-children";

type NativeSkill = { name: string; filePath: string };
type Manager = SuperContext["sessionManager"];
type Registry = {
  skills: readonly NativeSkill[];
  refreshSkills?(): Promise<readonly NativeSkill[]>;
  rediscoverForUnknownName?(): Promise<readonly NativeSkill[]> | undefined;
};
type Session = {
  sessionManager: Manager;
  readonly extensionRunner?: Runner;
  skills: readonly NativeSkill[];
  refreshSkillsAndCommands(): Promise<void>;
};
type Command = { name: string; extensionPath: string };
type Runner = {
  createContext(): SuperContext;
  runScoped<T>(callback: () => T): T;
  readonly extensions: readonly {
    readonly commands: ReadonlyMap<string, Command>;
    readonly handlers: ReadonlyMap<string, readonly ((...args: never[]) => unknown)[]>;
  }[];
};

export type SkillGateHost = {
  readonly AgentRegistry: typeof import("@oh-my-pi/pi-coding-agent/registry/agent-registry").AgentRegistry;
  AgentSession: { prototype: Session & {
    promptSkills: readonly NativeSkill[];
    skillRediscoveryHost(): Registry;
    renderUserSkillPrompt(skill: NativeSkill, ...args: unknown[]): Promise<unknown>;
  } };
  ExtensionRunner: { prototype: Runner & {
    getRegisteredCommands(...args: unknown[]): Command[];
    getCommand(name: string): Command | undefined;
  } };
  getActiveSkills(): readonly NativeSkill[];
  setActiveSkills(skills: readonly NativeSkill[]): void;
};

const reason = "This Superkit skill requires Superstack. Run /superstack to enable it for this branch.";
const aliases = new Set(["refactor", "unslop"]);
const hostGateKey = Symbol.for("omp-superkit.superstack-skill-gate");

type SkillPolicy = {
  owns(path: string): boolean;
  ownsCommand(command: Command): boolean;
};

function installHostGate(host: SkillGateHost) {
  const policies = new Map<string, SkillPolicy>();
  const startup = new WeakMap<(...args: never[]) => unknown, (ctx: SuperContext) => boolean>();
  const sessions = new WeakMap<object, Session>();
  let mainManager: Manager | undefined;
  const requestedSkill = new AsyncLocalStorage<readonly string[]>();
  let protocol: Promise<void> | undefined;
  const sessionProto = host.AgentSession.prototype;
  const runnerProto = host.ExtensionRunner.prototype;
  const skillProperty = Object.getOwnPropertyDescriptor(sessionProto, "skills");
  const promptProperty = Object.getOwnPropertyDescriptor(sessionProto, "promptSkills");
  const rawSkills = skillProperty?.get as (() => readonly NativeSkill[]) | undefined;
  const rawPromptSkills = promptProperty?.get;
  if (!rawSkills || !rawPromptSkills) throw new Error("Unsupported OMP session skill registry");

  const owned = (file: string) => [...policies.values()].some(policy => policy.owns(file));
  const routing = createChildRouting(host.AgentRegistry, rawSkills);
  const closed = (manager: object) => !routing.active(manager);
  const denied = (file: string, manager: Manager) => closed(manager) && owned(file);
  const visible = (skills: readonly NativeSkill[], open: boolean, requested?: readonly string[]) =>
    !open && skills.some(skill => owned(skill.filePath))
      ? skills.filter(skill => requested?.includes(skill.name) || !owned(skill.filePath)) : skills;
  const commandVisible = (command: Command, open: boolean) =>
    open || ![...policies.values()].some(policy => policy.ownsCommand(command));
  // The TUI snapshots its picker before session_start. Use its own runner's
  // branch and settings without publishing an admission or writing state.
  const catalogOpen = (runner: Runner | undefined, manager: Manager) => {
    const admission = routing.active(manager);
    if (admission !== undefined) return admission;
    if (!runner) return false;
    for (const extension of runner.extensions) {
      for (const handler of extension.handlers.get("session_start") ?? []) {
        const initial = startup.get(handler);
        if (initial) return runner.runScoped(() => initial(runner.createContext()));
      }
    }
    return false;
  };

  // Filter discovery and command dispatch, not explicit skill:// reads.
  Object.defineProperty(sessionProto, "skills", {
    ...skillProperty, get(this: Session) {
      if (this.sessionManager) sessions.set(this.sessionManager, this);
      return visible(rawSkills.call(this), catalogOpen(this.extensionRunner, this.sessionManager), requestedSkill.getStore());
    },
  });
  Object.defineProperty(sessionProto, "promptSkills", {
    ...promptProperty, get(this: Session) {
      return visible(rawPromptSkills.call(this), !closed(this.sessionManager));
    },
  });

  const rediscovery = sessionProto.skillRediscoveryHost;
  sessionProto.skillRediscoveryHost = function () {
    const registry = rediscovery.call(this);
    const refresh = registry.refreshSkills?.bind(registry);
    const unknown = registry.rediscoverForUnknownName?.bind(registry);
    const filter = (skills: readonly NativeSkill[]) => visible(skills, !closed(this.sessionManager), requestedSkill.getStore());
    // A name missing from the filtered registry can trigger native rediscovery.
    return {
      ...registry,
      ...(refresh && { refreshSkills: () => refresh().then(filter) }),
      ...(unknown && { rediscoverForUnknownName: () => unknown()?.then(filter) }),
    };
  };
  const renderSkill = sessionProto.renderUserSkillPrompt;
  sessionProto.renderUserSkillPrompt = async function (skill, ...args) {
    if (denied(skill.filePath, this.sessionManager)) throw new Error(reason);
    return renderSkill.call(this, skill, ...args);
  };

  const listCommands = runnerProto.getRegisteredCommands;
  const findCommand = runnerProto.getCommand;
  const visibleCommand = (runner: Runner, command: Command, open: boolean) => {
    if (commandVisible(command, open)) return command;
    // Native command registration is last-wins. If that winner is gated,
    // preserve the same order among the remaining owners.
    for (let i = runner.extensions.length - 1; i >= 0; i--) {
      const candidate = runner.extensions[i]?.commands.get(command.name);
      if (candidate && commandVisible(candidate, open)) return candidate;
    }
  };
  runnerProto.getRegisteredCommands = function (...args) {
    const open = catalogOpen(this, this.createContext().sessionManager);
    return listCommands.apply(this, args).flatMap(command => visibleCommand(this, command, open) ?? []);
  };
  runnerProto.getCommand = function (name) {
    const command = findCommand.call(this, name);
    return command && visibleCommand(this, command, !closed(this.createContext().sessionManager));
  };

  function publish(ctx: SuperContext) {
    if (ctx.agent.kind !== "main") return;
    mainManager = ctx.sessionManager;
    const session = sessions.get(ctx.sessionManager);
    const source = session && rawSkills ? rawSkills.call(session) : host.getActiveSkills();
    const filtered = visible(source, !closed(ctx.sessionManager));
    if (filtered !== host.getActiveSkills()) host.setActiveSkills(filtered);
  }
  return {
    policies,
    routing,
    startup,
    publish,
    installProtocol() {
      protocol ??= import("@oh-my-pi/pi-coding-agent/internal-urls").then(({ SkillProtocolHandler }) => {
        const prototype = SkillProtocolHandler.prototype;
        // OMP resolves explicit URIs through the same registry as the picker.
        // Include the qualified candidate OMP tries before the bare skill.
        for (const method of ["locate", "resolve"] as const) {
          const lookup = prototype[method];
          prototype[method] = function (url, context, ...args) {
            const name = url.rawHost || url.hostname;
            const member = url.pathname.split("/", 2)[1];
            const candidates = member ? [name, `${name}/${decodeURIComponent(member)}`] : [name];
            // The reader captures ToolSession.skills before resolving the URI.
            // Keep unrelated hidden names out of unknown-skill diagnostics.
            const manager = context?.session?.getAgentSession?.()?.sessionManager;
            const scoped = manager && context?.skills && closed(manager)
              ? { ...context, skills: visible(context.skills, false, candidates) } : context;
            return requestedSkill.run(candidates, () => lookup.call(this, url, scoped, ...args));
          };
        }
        const complete = prototype.complete;
        prototype.complete = async function () {
          const candidates = await complete.call(this);
          const admitted = new Set(visible(host.getActiveSkills(), !!mainManager && !closed(mainManager)).map(skill => skill.name));
          return candidates.filter(candidate => admitted.has(candidate.value));
        };
      });
      return protocol;
    },
    async refresh(ctx: SuperContext) {
      const session = sessions.get(ctx.sessionManager);
      if (session) await session.refreshSkillsAndCommands();
      publish(ctx);
    },
  };
}

function realPath(path: string): string {
  try { return realpathSync(path); }
  catch { return path; }
}

export function registerSuperstackSkillGate(pi: SuperApi, skillRoot: string, { active, initial }: {
  readonly active: (ctx: SuperContext) => boolean;
  readonly initial: (ctx: SuperContext) => boolean;
}) {
  const catalog = readFileSync(join(skillRoot, "superstack/references/pstack-catalog.md"), "utf8");
  const names = new Set(Array.from(catalog.matchAll(/^- \[`([\w-]+)`\]\(\.\.\/\.\.\/\1\/SKILL\.md\)/gm), match => match[1]));
  const root = realPath(skillRoot);
  // Saved native prompts keep their original paths across skill renames.
  const retiredPrompts = new Set(["recall", "correct"].flatMap(name =>
    [join(root, name, "SKILL.md"), join(skillRoot, name, "SKILL.md")]));
  const extensionRoot = dirname(root);
  const prefix = root + sep;
  const principles = join(root, "superstack", "references", "principles");
  const principle = (path: string) => path === principles || path.startsWith(principles + sep);
  const gated = (path: string) => principle(path) || (path.startsWith(prefix) && names.has(path.slice(prefix.length).split(sep, 1)[0]));
  const owns = (path: string) => isAbsolute(path) && (gated(path) || gated(realPath(path)));

  const host = pi.pi;
  let gate: ReturnType<typeof installHostGate> | undefined;
  if (host) {
    const proto = host.AgentSession.prototype as Session & { [hostGateKey]?: ReturnType<typeof installHostGate> };
    gate = proto[hostGateKey];
    if (!gate) {
      gate = installHostGate(host);
      Object.defineProperty(proto, hostGateKey, { value: gate });
    }
    gate.policies.set(root, {
      owns,
      ownsCommand(command) {
        if (!aliases.has(command.name) || !command.extensionPath) return false;
        const path = relative(extensionRoot, realPath(command.extensionPath));
        return path === "" || path === "index.ts";
      },
    });
  }

  const ownName = (name: string) => names.has(name.split("/").pop() ?? "");
  const unavailable = (name: string, ctx: SuperContext) =>
    ownName(name) && !active(ctx) &&
    !ctx.skills?.some(skill => skill.name === name && !owns(skill.filePath));
  const installedGate = gate;
  if (installedGate) {
    const initialize = async (_event: unknown, ctx: SuperContext) => {
      await installedGate.installProtocol();
      await installedGate.routing.start(ctx);
    };
    installedGate.startup.set(initialize, initial);
    pi.on("session_start", initialize);
  }
  return {
    ownsPrompt: (path: string) => retiredPrompts.has(path) || owns(path),
    ownName,
    inherited: (ctx: SuperContext) => gate?.routing.active(ctx.sessionManager),
    sync(ctx: SuperContext) {
      gate?.routing.sync(ctx, active(ctx));
      // The native context getter binds the current SDK session before its
      // branch's skill URI completions are rebuilt.
      if (gate) void ctx.skills;
      gate?.publish(ctx);
    },
    refresh(ctx: SuperContext) { return gate?.refresh(ctx); },
    input(text: string, ctx: SuperContext) {
      const name = /^\s*\/(skill:([\w/-]+)|(?:refactor|unslop))(?=\s|$)/i.exec(text);
      if (!name) return;
      const command = name[1].toLowerCase();
      if (!name[2] && pi.getCommands().some(entry => entry.name === command && entry.source === "extension")) return;
      if (!unavailable((name[2] ?? command).toLowerCase(), ctx)) return;
      ctx.ui.notify(reason, "info");
      return { handled: true };
    },
  };
}
