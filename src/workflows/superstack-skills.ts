import { readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import type { SuperApi, SuperContext } from "./super";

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
const loadNativePaths = () => Promise.all([
  import("@oh-my-pi/pi-coding-agent/tools/path-utils"),
  import("@oh-my-pi/pi-coding-agent/internal-urls"),
] as const);

type SkillPolicy = {
  owns(path: string): boolean;
  ownsCommand(command: Command): boolean;
};

function installHostGate(host: SkillGateHost) {
  const policies = new Map<string, SkillPolicy>();
  const admissions = new WeakMap<Manager, () => boolean>();
  const startup = new WeakMap<(...args: never[]) => unknown, (ctx: SuperContext) => boolean>();
  const sessions = new WeakMap<Manager, Session>();
  let mainManager: Manager | undefined;
  let completion: Promise<void> | undefined;
  const sessionProto = host.AgentSession.prototype;
  const runnerProto = host.ExtensionRunner.prototype;
  const skillProperty = Object.getOwnPropertyDescriptor(sessionProto, "skills");
  const promptProperty = Object.getOwnPropertyDescriptor(sessionProto, "promptSkills");
  const rawSkills = skillProperty?.get as ((this: Session) => readonly NativeSkill[]) | undefined;
  const rawPromptSkills = promptProperty?.get;
  if (!rawSkills || !rawPromptSkills) throw new Error("Unsupported OMP session skill registry");

  const closed = (manager?: Manager) => !(manager && admissions.get(manager)?.());
  const owned = (file: string) => [...policies.values()].some(policy => policy.owns(file));
  const denied = (file: string, manager?: Manager) => closed(manager) && owned(file);
  const visible = (skills: readonly NativeSkill[], open: boolean) =>
    !open && skills.some(skill => owned(skill.filePath)) ? skills.filter(skill => !owned(skill.filePath)) : skills;
  const commandVisible = (command: Command, open: boolean) =>
    open || ![...policies.values()].some(policy => policy.ownsCommand(command));
  // The TUI snapshots its picker before session_start. Use its own runner's
  // branch and settings without publishing an admission or writing state.
  const catalogOpen = (runner: Runner | undefined, manager: Manager) => {
    const admission = admissions.get(manager);
    if (admission) return admission();
    if (!runner) return false;
    for (const extension of runner.extensions) {
      for (const handler of extension.handlers.get("session_start") ?? []) {
        const initial = startup.get(handler);
        if (initial) return runner.runScoped(() => initial(runner.createContext()));
      }
    }
    return false;
  };

  // OMP's hideSkill only affects prompt presentation. Filter the live
  // session registry shared by the command catalog, dispatch, and skill://.
  Object.defineProperty(sessionProto, "skills", {
    ...skillProperty, get(this: Session) {
      if (this.sessionManager) sessions.set(this.sessionManager, this);
      return visible(rawSkills.call(this), catalogOpen(this.extensionRunner, this.sessionManager));
    },
  });
  Object.defineProperty(sessionProto, "promptSkills", {
    ...promptProperty, get(this: Session) { return visible(rawPromptSkills.call(this), !closed(this.sessionManager)); },
  });

  const rediscovery = sessionProto.skillRediscoveryHost;
  sessionProto.skillRediscoveryHost = function () {
    const registry = rediscovery.call(this);
    const refresh = registry.refreshSkills?.bind(registry);
    const unknown = registry.rediscoverForUnknownName?.bind(registry);
    const filter = (skills: readonly NativeSkill[]) => visible(skills, !closed(this.sessionManager));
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
    admissions,
    startup,
    publish,
    installCompletion() {
      // Native rediscovery republishes the process registry without going
      // through the session getter. Filter at the completion consumer too.
      completion ??= loadNativePaths().then(([, { SkillProtocolHandler }]) => {
        const prototype = SkillProtocolHandler.prototype;
        const complete = prototype.complete;
        prototype.complete = async function () {
          const candidates = await complete.call(this);
          const admitted = new Set(visible(host.getActiveSkills(), !closed(mainManager)).map(skill => skill.name));
          return candidates.filter(candidate => admitted.has(candidate.value));
        };
      });
      return completion;
    },
    raw(ctx: SuperContext) {
      const session = sessions.get(ctx.sessionManager);
      return session ? rawSkills.call(session) : host.getActiveSkills();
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

export function registerSuperstackSkillGate(pi: SuperApi, skillRoot: string, { active, admitted, initial }: {
  readonly active: (ctx: SuperContext) => boolean;
  readonly admitted: (ctx: SuperContext) => boolean;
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
  const matches = (test: (path: string) => boolean, path: string) => isAbsolute(path) && (test(path) || test(realPath(path)));
  const owns = (path: string) => matches(gated, path);
  const readReason = (ctx: SuperContext) => active(ctx) ? "The packaged Superstack skill is not admitted in this session." : reason;
  const denied = (ctx: SuperContext) => !active(ctx) ? owns
    : admitted(ctx) ? undefined : (path: string) => matches(principle, path);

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
    const initialize = () => installedGate.installCompletion();
    installedGate.startup.set(initialize, initial);
    pi.on("session_start", initialize);
  }
  pi.on("tool_call", async (event, ctx) => {
    if (!installedGate || event.toolName !== "read" || typeof event.input.path !== "string") return;
    const blocked = denied(ctx);
    if (!blocked) return;
    const [paths, urls] = await loadNativePaths();
    const router = urls.InternalUrlRouter.instance();
    const routed = (part: string) => router.canResolve(part);
    const urlLike = (part: string) => routed(part) || /^https?:\/\//i.test(part);
    // Match native dispatch, including quoted entries and paths that contain a
    // literal delimiter, rather than splitting selectors or arbitrary URLs.
    const deniedTarget = async (input: string): Promise<boolean> => {
      const path = input.startsWith("file://") ? paths.expandPath(input) : input;
      const parts = await paths.splitMixedUrlPathList(path, ctx.cwd, urlLike) ??
        await paths.splitDelimitedPathEntry(path, ctx.cwd, routed(path) ? { routedUrlPredicate: routed } : undefined);
      if (parts) {
        for (const part of parts) {
          if (await deniedTarget(part)) return true;
        }
        return false;
      }
      const normalized = router.normalize(path);
      if (/^skill:\/\//i.test(normalized)) {
        const url = urls.parseInternalUrl(router.split(normalized).path);
        const name = url.rawHost || url.hostname;
        const [head, ...tail] = url.pathname.slice(1).split("/");
        const skills = [...(ctx.skills ?? []), ...installedGate.raw(ctx)];
        const qualified = head ? skills.find(skill => skill.name === `${name}/${decodeURIComponent(head)}`) : undefined;
        const skill = qualified ?? skills.find(skill => skill.name === name);
        if (!skill) return unavailable(name, ctx);
        const member = (qualified ? tail : [head, ...tail]).map(part => decodeURIComponent(part)).join("/");
        return blocked(skill.filePath) || (member !== "" && blocked(join(dirname(skill.filePath), member)));
      }
      // Other internal URLs belong to the native reader, not the local path resolver.
      if (routed(normalized)) return false;
      const local = (await paths.splitPathAndSelPreferringLiteral(path, ctx.cwd)).path;
      return blocked(await paths.resolveReadPath(local, ctx.cwd));
    };
    if (await deniedTarget(event.input.path)) return { block: true, reason: readReason(ctx) };
  });
  pi.on("tool_result", (event, ctx) => {
    // Suffix recovery and resource routing can discover a path after
    // tool_call. Check the resolved file provenance before releasing bytes.
    if (event.toolName !== "read" || !event.details || typeof event.details !== "object") return;
    const blocked = denied(ctx);
    if (!blocked) return;
    const details = event.details;
    const linked = "displayReadTargetLinks" in details && Array.isArray(details.displayReadTargetLinks)
      ? details.displayReadTargetLinks : [];
    const source = "meta" in details && details.meta && typeof details.meta === "object" &&
      "source" in details.meta ? details.meta.source : undefined;
    const targets: readonly unknown[] = [
      ...linked,
      "resolvedPath" in details ? details.resolvedPath : undefined,
      "displayTarget" in details ? details.displayTarget : undefined,
      source && typeof source === "object" && "type" in source && source.type === "path" && "value" in source
        ? source.value : undefined,
    ];
    if (targets.some(target => typeof target === "string" && blocked(target))) {
      return { content: [{ type: "text", text: readReason(ctx) }], details: {}, isError: true };
    }
  });
  return {
    ownsPrompt: (path: string) => retiredPrompts.has(path) || owns(path),
    ownName,
    sync(ctx: SuperContext) {
      gate?.admissions.set(ctx.sessionManager, () => active(ctx));
      // The native context getter binds the current SDK session before its
      // branch's skill URI completions are rebuilt.
      if (gate && ctx.agent.kind === "main") void ctx.skills;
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
