import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerDecisionSkills } from "./decision-skills";
import { registerGoalContinuation } from "./goal-continuation";
import { branchView } from "./goal-evidence";
import type { GoalToolResult } from "./goal-progress";
import { quoteChillax, registerPositionalChillax } from "./native-keywords";
import { messageText, nativeSkillDetails, nativeSkillInvocation, sameSkillPath, skillInvocationHeader } from "./native-skill";
import { registerContinuationControls } from "./super-control";
import { continuationIntent } from "./super-continuation";
import { createSuperstack, superstackPrefix } from "./superstack";
import { registerStackAliases, type Picker } from "./superstack-aliases";

export type SuperSessionEntry = {
  readonly type: string; readonly customType?: string; readonly data?: unknown; readonly mode?: string; readonly message?: unknown;
  readonly timestamp?: string; readonly content?: unknown; readonly details?: unknown; readonly attribution?: string;
  readonly display?: boolean; readonly excludeFromContext?: boolean;
};
export type SuperGoalEvent = {
  readonly goal?: { readonly id?: string; readonly objective?: string; readonly status?: string; readonly createdAt?: number } | null;
};
type NativeModes = {
  readonly goal: { readonly status: "inactive" | "active" | "paused"; readonly objective?: string };
  readonly plan?: { readonly status: "inactive" | "active" | "paused" };
  readonly loop?: { readonly status: "inactive" | "active" | "paused" };
};

export interface SuperContext {
  readonly skills?: readonly { name: string; filePath: string; hide?: boolean }[];
  hideSkill?(name: string): Promise<void>;
  unhideSkill?(name: string): Promise<void>;
  abort(): void;
  cwd: string;
  model?: { id: string; provider?: string };
  mode?: string;
  isIdle?(): boolean;
  hasPendingMessages?(): boolean;
  getAsyncJobSnapshot?(): { running: readonly unknown[]; delivery: { queued: number; delivering: boolean; pendingJobIds: readonly string[] } } | null;
  runEphemeralTurn?(options: { promptText: string; tools: false; minimizeEffort: boolean; purpose: string }): Promise<{ replyText: string; assistantMessage: { stopReason: string } }>;
  agent: { kind: "main" | "sub"; id?: string; name?: string };
  sessionManager: {
    getSessionId(): string;
    getBranch(): readonly SuperSessionEntry[];
    getBranchView?(): readonly SuperSessionEntry[];
    getEntries?(): readonly SuperSessionEntry[];
    getEntriesView?(): readonly SuperSessionEntry[];
    ensureOnDisk?(): Promise<void>;
  };
  sessionModes?: {
    getState(): NativeModes;
    set(request: { readonly mode: "goal"; readonly action: "pause" | "resume" } |
      { readonly mode: "plan"; readonly action: "enter" }): Promise<
      { readonly ok: true; readonly changed: boolean; readonly state: NativeModes } |
      { readonly ok: false; readonly code: string; readonly message: string }
    >;
  };
  ui: {
    notify(message: string, level: "warning" | "info"): void;
    addAutocompleteProvider?(factory: (current: Picker) => Picker): void;
    getEditorText?(): string;
    onTerminalInput?(handler: (data: string) => undefined): () => void;
    readonly composer?: {
      addDecorator(decorator: (text: string) => readonly {
        readonly from: number; readonly to: number; readonly s: string; readonly label?: string;
      }[]): () => void;
    };
  };
}
interface InputEvent { text: string; source: "interactive" | "rpc" | "extension" }
interface InputEventResult { text?: string; handled?: boolean }
interface SuperMessage { customType: string; content: string; display: false }
type ContextMessage = Record<string, unknown>;
type ToolCallBlock = { readonly block: true; readonly reason: string };
export type SuperStopEvent = {
  readonly signal: AbortSignal;
  readonly messages: readonly Readonly<ContextMessage>[];
  readonly stop_hook_active: boolean;
};
export interface SuperApi {
  readonly pi?: {
    readonly AgentRegistry?: typeof import("@oh-my-pi/pi-coding-agent/registry/agent-registry").AgentRegistry;
    readonly AgentSession?: { prototype: { sessionManager: SuperContext["sessionManager"] } };
    parseSkillInvocation?(text: string, draft: readonly string[]): { name: string } | undefined;
  };
  registerCommand(name: string, options: { description: string; handler: (args: string, ctx: SuperContext) => Promise<void> }): void;
  getCommands(): readonly { readonly name: string; readonly source: string; readonly path?: string }[];
  getActiveTools(): readonly string[];
  sendUserMessage(content: string): void | Promise<void>;
  sendMessage(message: SuperMessage & { attribution: "agent"; details: { sessionId: string; goalId: string; attempt: string } },
    options: { triggerTurn: true }): void;
  registerFlag(name: string, options: { description: string; type: "boolean"; default: boolean }): void;
  getFlag(name: string): boolean | string | undefined;
  appendEntry(customType: string, data: unknown): void;
  on(event: "input", handler: (event: InputEvent, ctx: SuperContext) => InputEventResult | void | Promise<InputEventResult | void>): void;
  on(event: "tool_execution_start", handler: (event: { toolCallId: string; toolName: string; args: unknown }, ctx: SuperContext) => void): void;
  on(event: "tool_call", handler: (event: { toolName: string; input: Record<string, unknown> }, ctx: SuperContext) => ToolCallBlock | undefined | Promise<ToolCallBlock | undefined>): void;
  on(event: "tool_call_final", handler: (event: { toolCallId: string; toolName: string; parentToolCallId?: string }, ctx: SuperContext) => void): void;
  on(event: "tool_result", handler: (event: GoalToolResult, ctx: SuperContext) => void): void;
  on(event: "goal_updated", handler: (event: SuperGoalEvent, ctx: SuperContext) => void): void;
  on(event: "mode_changed", handler: (event: { readonly state: NativeModes; readonly previous?: NativeModes }, ctx: SuperContext) => void | Promise<void>): void;
  on(event: "agent_start", handler: (event: unknown, ctx: SuperContext) => void): void;
  on(event: "agent_end", handler: (event: { readonly messages: readonly Readonly<ContextMessage>[];
    readonly willContinue?: boolean; readonly awaitingAsyncWork?: boolean }, ctx: SuperContext) => void | Promise<void>): void;
  on(event: "message_start" | "message_end", handler: (event: { readonly message: Readonly<ContextMessage> }, ctx: SuperContext) => void): void;
  on(event: "session_start" | "session_switch" | "session_branch" | "session_tree" | "session_compact", handler: (event: unknown, ctx: SuperContext) => void | Promise<void>): void;
  on(event: "before_agent_start", handler: (event: { prompt: string; reason?: "prompt" | "revive"; systemPrompt: string[] }, ctx: SuperContext) => { systemPrompt: string[]; message?: SuperMessage } | undefined): void;
  on(event: "context", handler: (event: { messages: ContextMessage[] }, ctx: SuperContext) =>
    { messages: ContextMessage[] } | undefined | Promise<{ messages: ContextMessage[] } | undefined>): void;
  on(event: "session_stop", handler: (event: SuperStopEvent, ctx: SuperContext) => { continue: true; additionalContext: string } | undefined): void;
}

// Keep persisted session keys, policy markers and shipped CLI flags stable.
const stateType = "omp-super:state";
export const superDirectiveType = "omp-super:directive";
const skillRoot = fileURLToPath(new URL("../../skills/", import.meta.url));
const superCommand = "super";
const literalTaskWorkflows = new Set(["improve-task-prompt", "restate-user-intent", "reframe-with-domain-terms", "unslop"]);
const skillBodies = new Map<string, string>();

export function admittedShippedSkill(pi: Pick<SuperApi, "getCommands">, ctx: SuperContext, name: string): boolean {
  const skills = ctx.skills;
  // Native skill commands can be disabled independently of the readable skill registry.
  const path = skills ? skills.find(skill => skill.name === name)?.filePath : pi.getCommands().find(command =>
    command.source === "skill" && command.name === `skill:${name}`)?.path;
  return sameSkillPath(path, join(skillRoot, name, "SKILL.md"));
}

function shippedSkillBody(name: string): string {
  const cached = skillBodies.get(name);
  if (cached !== undefined) return cached;
  const body = readFileSync(join(skillRoot, name, "SKILL.md"), "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
  skillBodies.set(name, body);
  return body;
}
export const superDirective = shippedSkillBody(superCommand).split("<super-mode>")[1].split("</super-mode>")[0];
const segmentEnd = String.raw`(?![-_.]?[A-Za-z0-9])`;
// A mode invocation leads the input; mentions inside the task remain ordinary text.
const invocationStart = String.raw`^\s*\/?`;
const invocationEnd = String.raw`(?=[\s:.,!?]|$)`;
const workflowEnd = segmentEnd + String.raw`(?!\.[/\\])` + invocationEnd;
const nativeGoalInvocation = new RegExp(invocationStart + superCommand + segmentEnd + invocationEnd, "i");
const nativeKeyword = /(?<![\p{L}\p{N}_./\\-])(?<!::)(?:ultrathink|orchestrate|workflowz|jevify)(?![\p{L}\p{N}_/\\-])(?!\.[\p{L}\p{N}_-])(?!\()/u;
const superPolicyBlock = /^<omp-super-(?:policy|continuation-paused)>/;
const triggers = new Map([
  ["super-graph", "workflowz"], ["super-plan", "ultrathink"],
  ["super-run", "orchestrate"], ["super-research", "workflowz"],
]);
const pointerNames = ["web-browser", "debugging", "review-work", "eval-integrity", "visual-qa", "visualize",
  "frontend", "data-scientist", "unslop", "reflect-on-mnemopi-memory", "refactor"];
// OMP owns /browser. Only SUPER workflows accept bare names.
const skillForCommand = (name: string) => name === "web-browser" ? "browser" : name;
const workflowLead = new RegExp(
  String.raw`^\s*(?:/?(${[...triggers.keys()].join("|")})${workflowEnd}|/(${pointerNames.join("|")})(?=\s|$))`, "i");

const slashSkill = /^\s*\/skill:([\w-]+)(?=\s|$)\s*/;

/** SUPER ignores quoted code and already-expanded directive/pointer blocks. */
export function visibleSuperText(text: string): string {
  const mask = (value: string) => value.replace(/[^\r\n]/g, "\0");
  if (/\[IMPORTANT:\s*User invoked the "[^"\r\n]+" skill; follow its instructions\./i.test(text) ||
    /^\s*(?:\[(?:[A-Z][A-Z0-9_-]{2,}|[\w.-]+ -> [\w.-]+)\]|[A-Z][\w.-]{0,30} \([^()\s]{1,40}\)(?:, | to )[\w.-]{1,40}:)/.test(text)) {
    return mask(text);
  }
  text = text.replace(/<(omp-[a-z0-9-]+-pointer|super-mode|omp-super-reminder)>[\s\S]*?<\/\1>/gi, mask);
  const fences = /^ {0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/gm;
  for (;;) {
    const opening = fences.exec(text);
    if (!opening) break;
    const closing = new RegExp(`^ {0,3}${opening[1][0]}{${opening[1].length},}[ \\t]*\\r?$`, "gm");
    closing.lastIndex = fences.lastIndex;
    const end = closing.test(text) ? closing.lastIndex : text.length;
    text = text.slice(0, opening.index) + mask(text.slice(opening.index, end)) + text.slice(end);
    fences.lastIndex = end;
  }
  return text.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, mask)
    .replace(/^ {0,3}>[^\n]*/gm, mask)
    .replace(/"[^"\n]*"|\u201C[^\u201D\n]*\u201D/g, mask)
    .replace(/(?<![a-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s<>"'`]+/gi, mask)
    .replace(/\b(?:do\s+not|don['\u2019]t|dont|never)\s+(?:load|use|run|invoke|start|trigger|arm|enable)\b[^.;:!?\n]*?(?=[.;:!?\n]|\s(?:but|then|instead|however)\b|\s[\u2014\u2013-]\s|$)/gi, mask);
}

function workflowPrefix(text: string) {
  const match = workflowLead.exec(text);
  if (match) return { name: skillForCommand((match[1] ?? match[2]).toLowerCase()), length: match[0].length };
}

export function parseInvocation(prompt: string, masked?: string) {
  const native = nativeSkillInvocation(prompt);
  if (native) return { text: native.args, workflow: native.name, invocationLength: 0, native };
  const command = slashSkill.exec(prompt);
  if (command) return { text: prompt.slice(command[0].length), workflow: command[1], invocationLength: 0, direct: true };
  const skill = /^\s*\[IMPORTANT:\s*User invoked the "([^"\r\n]+)" skill;/.exec(prompt);
  if (skill && !skillInvocationHeader.test(prompt)) {
    // Keep intent classification for abbreviated envelopes; they do not deduplicate pointers.
    const text = prompt.trimEnd().match(/\r?\n\[Skill directory: [^\r\n]+\]\r?\nResolve relative paths in this skill[^\r\n]*(?:\r?\nUser: ([\s\S]*))?$/)?.[1] ?? "";
    return { text, workflow: skill[1], invocationLength: 0 };
  }
  const visible = masked ?? visibleSuperText(prompt);
  const stack = superstackPrefix(visible);
  const match = stack ? undefined : workflowPrefix(visible);
  return { text: prompt, visible, direct: true, workflow: stack ? "superstack" : match?.name,
    invocationLength: stack?.length ?? match?.length ?? nativeGoalInvocation.exec(visible)?.[0].length ?? 0 };
}

/** Only request classification needs to consume a leading native keyword. */
export function superRequest(prompt: string): { text: string; workflow?: string; invocationLength: number; literalTask?: true } {
  const { text, workflow, invocationLength, visible } = parseInvocation(prompt);
  const request = { text, workflow, invocationLength };
  // In a text transformation, command-like arguments are the material to rewrite.
  if (workflow && literalTaskWorkflows.has(workflow)) return { ...request, literalTask: true };
  const remaining = invocationLength ? visibleSuperText(text.slice(invocationLength)) : visible ?? visibleSuperText(text);
  const trimmed = remaining.trimStart();
  const keyword = nativeKeyword.exec(trimmed);
  if (keyword?.index === 0) request.invocationLength += remaining.length - trimmed.length + keyword[0].length;
  return request;
}

export function registerSuper(pi: SuperApi, {
  loadRecoveryHost, ...stackOptions
}: NonNullable<Parameters<typeof createSuperstack>[2]> & {
  readonly loadRecoveryHost?: Parameters<typeof registerGoalContinuation>[2];
} = {}): void {
  pi.registerFlag("super-disabled", { description: "Disable automatic SUPER mode activation", type: "boolean", default: false });
  pi.registerFlag("super-workflows-disabled", { description: "Disable SUPER workflow pointers and Superstack routing", type: "boolean", default: false });
  const stack = createSuperstack(pi, {
    path: join(skillRoot, "superstack", "SKILL.md"),
    body: () => shippedSkillBody("superstack"),
    visible: visibleSuperText,
    admitted: ctx => admittedShippedSkill(pi, ctx, "superstack"),
  }, stackOptions);
  // ctx.skills also contains hidden skills. Discovery alone never authorizes
  // advertising a gated procedure in Superkit's own context or directives.
  const available = (ctx: SuperContext, name: string) => !stack.skills.ownName(name) || stack.active(ctx);
  let armed: boolean | "compacted" = false;
  let pending: { source?: InputEvent["source"]; command?: boolean; positional?: string } = {};
  let pendingNative: string | undefined;
  const arm = () => {
    if (!armed) { armed = true; pi.appendEntry(stateType, true); }
  };
  const continuation = registerContinuationControls(pi, arm);
  const goal = registerGoalContinuation(pi, ctx =>
    armed && !pi.getFlag("super-disabled") ? continuation.recoveryGoalId(ctx) : undefined,
    loadRecoveryHost);

  const withoutChillax = (text: string, ctx: SuperContext, masked?: string): Promise<string> | undefined => {
    if (ctx.agent.kind !== "main" || !text.includes("chillax")) return;
    const objective = text.replace(/^\s*\/goal\s+/i, "");
    const visible = objective === text && masked !== undefined ? masked : visibleSuperText(objective);
    const superActive = !pi.getFlag("super-disabled") &&
      ((armed && !continuation.isStopped(ctx)) || nativeGoalInvocation.test(visible));
    if (!superActive && (pi.getFlag("super-workflows-disabled") ||
      !triggers.has(parseInvocation(objective, visible).workflow ?? ""))) return;
    return import("@oh-my-pi/pi-coding-agent/session/magic-keywords")
      .then(({ magicKeywordRanges }) => quoteChillax(text, magicKeywordRanges));
  };
  registerPositionalChillax(pi, (text, ctx) => withoutChillax(text, ctx)?.then(quoted => {
    pending.positional = quoted;
    return quoted;
  }));

  for (const event of ["session_start", "session_switch", "session_branch", "session_tree"] as const) pi.on(event, async (payload, ctx) => {
    const ready = goal.restore(event, payload, ctx);
    const branch = branchView(ctx);
    // Tree moves change the visible transcript, not the live native goal.
    continuation.restore(ctx, event === "session_tree" ? undefined : branch);
    stack.restore(ctx, branch);
    pending = {};
    pendingNative = undefined;
    armed = branch.findLast(entry =>
      entry.type === "custom" && entry.customType === stateType && typeof entry.data === "boolean")?.data === true;
    await Promise.all([ready, stack.skills.refresh(ctx)]);
  });
  pi.on("session_compact", () => { if (armed) armed = "compacted"; });
  // Admission and keyword protection must see the same objective. Only an
  // interactive /super is normalized; direct command delivery cannot create a goal.
  const routeInput = (raw: string, ctx: SuperContext, source?: InputEvent["source"]) => {
    const interactive = source === "interactive" && ctx.agent.kind === "main";
    const normalize = (text: string) => interactive ? text.replace(/^(\s*)\/(super)(?=\s|$)/i, "$1$2") : text;
    const objective = normalize(raw);
    const visible = visibleSuperText(objective);
    const dispatch = (text: string) => {
      const transformed = text !== raw ? { text } : undefined;
      if (source) {
        const result = stack.input(text, ctx);
        if (!result || "text" in result) pending.source = source;
        if (result) return result;
        continuation.renewTurns();
        const stopped = continuation.resetGoalInput(ctx);
        if (interactive) {
          const task = transformed ? normalize(text) : objective;
          if (nativeGoalInvocation.test(visible)) {
            if (stopped || pi.getFlag("super-disabled")) return transformed;
            return continuation.startGoal(ctx, task) ?? transformed;
          }
          // A masked /super relay is prose, not a second chance for command dispatch.
          if (objective !== raw) return { text: task };
        }
      }
      const match = ctx.agent.kind === "main" && !pi.getFlag("super-workflows-disabled") && workflowPrefix(visible);
      if (!match) return transformed;
      const plan = interactive && match.name === "super-plan";
      const keyword = triggers.get(match.name);
      if (!keyword || (!plan && !/^(?:\s|$)/.test(visible.slice(match.length)))) return transformed;
      const args = text.slice(match.length);
      // Only /super-plan must be dispatched as a slash command before the plan guard.
      const command = plan ? "/super-plan" : text.slice(0, match.length);
      const trigger = nativeKeyword.test(args) ? "" : " " + keyword;
      return { text: command + trigger + (plan && args && !args.startsWith(" ") ? " " : "") + args };
    };
    const quoted = withoutChillax(raw, ctx, visible);
    return quoted ? quoted.then(dispatch) : dispatch(raw);
  };
  pi.on("input", (event, ctx) => {
    if (event.source === "extension") {
      pending.source = event.source;
      return;
    }
    if (ctx.agent.kind === "main") {
      stackOptions.keyword?.record(event.text);
      const command = event.text.trim();
      const interactive = event.source === "interactive";
      if (interactive) goal.submit(command);
      const control = continuation.input(ctx, command, interactive);
      if (control) return control;
    }
    return routeInput(event.text, ctx, event.source);
  });
  const aliases = new Map<string, Parameters<SuperApi["registerCommand"]>[1]>();
  for (const primary of [superCommand, ...triggers.keys(), ...pointerNames]) {
    const name = skillForCommand(primary);
    const command: Parameters<SuperApi["registerCommand"]>[1] = {
      description: name === superCommand ? "Enable SUPER mode, or use /super resume to resume the paused goal"
        : name === "review-work" ? "Verify completed work for final sign-off with hands-on QA and independent review"
        : `Run the ${primary} workflow`,
      handler: async (args, ctx) => {
        if (stack.skills.ownName(name)) {
          if (!stack.active(ctx)) {
            stack.skills.block(ctx);
            return;
          }
          if (!admittedShippedSkill(pi, ctx, name)) {
            ctx.ui.notify(`The native ${name} skill from Superkit is unavailable in this session.`, "info");
            return;
          }
        }
        if (name === "super-plan" && !pi.getFlag("super-workflows-disabled")) {
          if (ctx.agent.kind !== "main") return;
          if (ctx.mode === "tui" && ctx.sessionModes) {
            const sessionId = ctx.sessionManager.getSessionId();
            const result = await ctx.sessionModes.set({ mode: "plan", action: "enter" });
            if (sessionId !== ctx.sessionManager.getSessionId()) return;
            if (!result.ok || result.state.plan?.status !== "active") {
              ctx.ui.notify(`SUPER Plan: ${result.ok ? "OMP did not enter plan mode." : result.message}`, "warning");
              return;
            }
          }
        }
        pending.command = true;
        continuation.renewTurns();
        // Slash expansion is disabled by sendUserMessage(); the input hook
        // above owns the interactive native goal route.
        let task = args;
        if (literalTaskWorkflows.has(name) && args) {
          // OMP scans sendUserMessage prose for magic keywords, and accepts mixed stock fence markers.
          let fenceLength = 3;
          for (const run of args.matchAll(/[`~]+/g)) fenceLength = Math.max(fenceLength, run[0].length + 1);
          const fence = "`".repeat(fenceLength);
          task = `${fence}\n${args}\n${fence}`;
        }
        const lead = pointerNames.includes(primary) ? `/${primary}` : primary;
        const text = name === superCommand ? `${name}${task ? ` ${task}` : ""}` : `${lead}\n\n${task}`;
        const input = await routeInput(text, ctx);
        // Print mode can shut down as soon as the command handler returns.
        await pi.sendUserMessage(input && "text" in input ? input.text : text);
      },
    };
    if (stack.skills.ownName(name)) aliases.set(primary, command);
    else pi.registerCommand(primary, command);
  }
  registerStackAliases(pi, aliases);

  pi.on("context", (event, ctx) => {
    const messages = stack.project(event.messages, ctx);
    const result = messages ? { messages } : undefined;
    const refresh = stack.skills.refresh(ctx);
    return refresh ? refresh.then(() => result) : result;
  });
  registerDecisionSkills(pi, skillRoot, stack.active, (ctx, name) =>
    available(ctx, name) && admittedShippedSkill(pi, ctx, name));

  // Queued inputs can arrive before the first skill is delivered. Only OMP's
  // user-attributed delivery proves that an expanded prompt was not pasted.
  pi.on("message_start", ({ message }, ctx) => {
    if (ctx.agent.kind !== "main") return;
    goal.messageStart(message, ctx);
    if (message.role === "user" && message.attribution !== "agent" && !message.synthetic) {
      // A cancellation clause revokes Research, not the scope of another task.
      const text = visibleSuperText(messageText(message)).replace(/(?<!\w)'[^'\r\n]+'(?!\w)/g, "").trim();
      const cancel = /(?:^|[.!?;,\n]\s*)(?:please\s+)?(?:do not|don['’]t|never)\s+(?:resume|continue)\b/i;
      const intent = continuationIntent(text);
      if (intent === "status" || intent === "stop" || cancel.test(text)) continuation.selectResearch(ctx, false);
    }
    if (!pendingNative || pi.getFlag("super-workflows-disabled")) return;
    const details = nativeSkillDetails(message);
    if (!details || details.name !== pendingNative || !details.prompt ||
      slashSkill.exec(details.prompt)?.[1] !== pendingNative ||
      !sameSkillPath(details.path, join(skillRoot, pendingNative, "SKILL.md"))) return;
    continuation.selectResearch(ctx, pendingNative === "super-research");
    pendingNative = undefined;
  });

  pi.on("before_agent_start", (event, ctx) => {
    pendingNative = undefined;
    const { source, command, positional } = pending;
    pending = {};
    const stopped = continuation.resetGoalInput(ctx);
    if (ctx.agent.kind !== "main") {
      const blocks = event.systemPrompt.filter(block => !superPolicyBlock.test(block));
      return blocks.length === event.systemPrompt.length ? undefined : { systemPrompt: blocks };
    }
    const { native, text: args, workflow: requested, invocationLength, direct, visible } = parseInvocation(event.prompt);
    // Only stripping a goal prefix or entering a skill's arguments changes
    // the text boundary at which relay and quotation masks are evaluated.
    const body = requested && literalTaskWorkflows.has(requested) ? args.slice(0, invocationLength) : args;
    const objective = body.replace(/^\s*\/goal\s+/i, "");
    const text = requested === "superstack" ? "" : objective === args && visible !== undefined ? visible : visibleSuperText(objective);
    // Initial CLI prompts may bypass the input event; child briefs never arm workflows.
    const eligible = command || source !== "extension";
    if (event.reason !== "revive") {
      stack.prepare({
        prompt: event.prompt,
        source,
        specialist: eligible && requested !== undefined && requested !== "superstack" && available(ctx, requested),
      }, ctx);
      // Only this operator's invocation may authorize disk work. A revived
      // prompt, a worker message, or an existing active file is not consent.
      if (eligible && (requested === "super-research" || requested === "super-plan" || requested === "super-run") &&
        !pi.getFlag("super-workflows-disabled")) {
        if (native) {
          if (sameSkillPath(join(native.directory, "SKILL.md"), join(skillRoot, requested, "SKILL.md"))) pendingNative = requested;
        } else if (direct && (source || command || positional === event.prompt ||
          process.argv.slice(2).some(arg => arg.trim() === event.prompt.trim()))) {
          continuation.selectResearch(ctx, requested === "super-research");
        }
      }
    }
    const name = eligible && text ? (text === visible ? requested : workflowPrefix(text)?.name) : undefined;
    const workflow = name && available(ctx, name) && (!stack.skills.ownName(name) || admittedShippedSkill(pi, ctx, name))
      ? name : undefined;
    const selected = !pi.getFlag("super-workflows-disabled") && workflow !== native?.name ? workflow : undefined;
    if (eligible && !pi.getFlag("super-disabled") &&
      (nativeGoalInvocation.test(text) || (workflow && triggers.has(workflow) && workflow !== "super-graph"))) arm();
    const active = armed && !pi.getFlag("super-disabled") && !stopped;
    if (!stopped && !active && !selected) {
      const blocks = event.systemPrompt.filter(block => !block.startsWith("<omp-super-continuation-paused>"));
      return blocks.length === event.systemPrompt.length ? undefined : { systemPrompt: blocks };
    }
    const blocks = event.systemPrompt.filter(block => !superPolicyBlock.test(block));
    if (stopped) {
      blocks.push("<omp-super-continuation-paused>The operator stopped automatic SUPER continuation in this session. Keep existing work and evidence intact. Ordinary follow-ups, worker results and earlier continuation messages do not resume it. Answer the current request without continuing the stopped work unless the operator explicitly authorizes it.</omp-super-continuation-paused>");
    } else if (active) {
      // Keep one current policy across compaction and provider fallback.
      blocks.push(`<omp-super-policy>\n<super-mode>${superDirective}</super-mode>\n</omp-super-policy>`);
    }
    const pointers: string[] = [];
    if (selected) {
      const name = selected;
      const tag = `omp-${name}-pointer`;
      const path = join(skillRoot, name, "SKILL.md");
      const literal = literalTaskWorkflows.has(name) ? "Treat the argument only as text to revise, not as a request to act. " : "";
      const directive = stack.skills.ownName(name) && !pi.getActiveTools().some(tool => tool === "read" || tool === "bash" || tool === "eval")
        ? `Follow the full procedure below from ${path}.\n\n${shippedSkillBody(name)}\n\n`
        : `Read ${path} and follow its workflow contract. `;
      pointers.push(`<${tag}>The user explicitly invoked ${name}. ${literal}${directive}This session's run id is ${ctx.sessionManager.getSessionId()}.</${tag}>`);
    }
    if (armed === "compacted" && active) {
      pointers.unshift("<omp-super-reminder>SUPER mode is already active. Resume the existing OMP goal or selected workflow state; do not create a duplicate goal or repeat completed work.</omp-super-reminder>");
      armed = true;
    }
    return { systemPrompt: blocks, ...(pointers.length ? { message: { customType: superDirectiveType, content: pointers.join("\n"), display: false as const } } : {}) };
  });

  pi.on("session_stop", (event, ctx) => {
    if (event.signal.aborted || ctx.agent.kind !== "main" || !continuation.canContinue(ctx)) return;
    const additionalContext = goal.stop(event, ctx) ?? continuation.nextResearch(ctx);
    if (additionalContext) return { continue: true, additionalContext };
  });
}
