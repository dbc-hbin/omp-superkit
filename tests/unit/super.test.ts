import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerSuper, superRequest, visibleSuperText } from "../../src/workflows/super";
import type { SuperApi, SuperContext, SuperSessionEntry } from "../../src/workflows/super";

type Handler = (event: never, ctx: SuperContext) => unknown;
interface Prepared { systemPrompt: string[]; message?: { content: string; display: boolean } }
interface Continued { continue: boolean; additionalContext: string }
class Host {
  handlers = new Map<string, Handler[]>();
  flags = new Map<string, boolean>();
  entries: SuperSessionEntry[] = [];
  branch: SuperSessionEntry[] | undefined;
  sessionId = "test-session";
  notices: string[] = [];
  warnings: string[] = [];
  commands = new Map<string, (args: string, ctx: SuperContext) => Promise<void>>();
  skillCommands: ReturnType<SuperApi["getCommands"]> = [];
  submitted: string | undefined;
  asides: Parameters<SuperApi["sendMessage"]>[0][] = [];
  context: SuperContext;
  constructor(cwd = ".", loadRecoveryHost?: NonNullable<Parameters<typeof registerSuper>[1]>["loadRecoveryHost"]) {
    this.context = {
      cwd, agent: { kind: "main" },
      abort: () => { throw new Error("Unexpected turn abort"); },
      sessionManager: { getSessionId: () => this.sessionId, getBranch: () => this.branch ?? this.entries, getEntries: () => this.entries },
      ui: { notify: (message, level) => { (level === "warning" ? this.warnings : this.notices).push(message); } },
    };
    const api: SuperApi = {
      registerCommand: (name, options) => { this.commands.set(name, options.handler); },
      getCommands: () => this.skillCommands,
      getActiveTools: () => [],
      sendUserMessage: content => { this.submitted = content; },
      sendMessage: message => { this.asides.push(message); },
      registerFlag: (name, options) => { this.flags.set(name, options.default); },
      getFlag: name => this.flags.get(name),
      appendEntry: (customType, data) => { this.entries.push({ type: "custom", customType, data }); },
      on: (event, handler) => { this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler as Handler]); },
    };
    registerSuper(api, { loadRecoveryHost });
  }
  emit(event: string, payload: unknown = {}): unknown {
    let result: unknown;
    for (const handler of this.handlers.get(event) ?? []) {
      result = handler(payload as never, this.context) ?? result;
    }
    return result;
  }
  async command(name: string, args = ""): Promise<void> {
    const handler = this.commands.get(name);
    if (!handler) throw new Error(`Command not registered: ${name}`);
    await handler(args, this.context);
  }
  prepare(prompt: string, source: "interactive" | "rpc" | "extension" = "interactive", systemPrompt = ["host", "project rules"]): Prepared | undefined {
    const inputResult = this.emit("input", { text: prompt, source }) as { text?: string } | undefined;
    return this.emit("before_agent_start", { prompt: inputResult?.text ?? prompt, systemPrompt }) as Prepared | undefined;
  }
}

const skillDirectory = (name: string) => fileURLToPath(new URL(`../../skills/${name}`, import.meta.url));
// Git may check SKILL.md out with CRLF (core.autocrlf); tests build their own LF and CRLF envelopes.
const skillBody = (name: string) => readFileSync(join(skillDirectory(name), "SKILL.md"), "utf8").replaceAll("\r\n", "\n").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
const expandedSkill = (name: string, args: string, directory = skillDirectory(name)) =>
  `[IMPORTANT: User invoked the "${name}" skill; follow its instructions. Full skill below.]\n\n${skillBody(name)}\n\n---\n\n[Skill directory: ${directory}]\nResolve relative paths in this skill against this directory.${args ? `\n\nUser: ${args}` : ""}`;

describe("native SUPER Plan admission", () => {
  test("enters the native read-only mode before submitting the planning request", async () => {
    const host = new Host();
    host.context.mode = "tui";
    const state = { goal: { status: "inactive" as const }, plan: { status: "active" as const } };
    host.context.sessionModes = {
      getState: () => state,
      set: async request => {
        expect(request).toEqual({ mode: "plan", action: "enter" });
        expect(host.submitted).toBeUndefined();
        return { ok: true, changed: true, state };
      },
    };
    await host.command("super-plan", "Plan the import");
    expect(host.submitted).toBe("super-plan ultrathink\n\nPlan the import");
    expect(host.entries).toEqual([]);
    expect(host.emit("input", { text: "super-plan inspect only", source: "interactive" }))
      .toEqual({ text: "/super-plan ultrathink inspect only" });
  });

  test.each(["busy", "conflict", "disabled", "invalid_request"])("a native %s refusal submits no model request", async code => {
    const host = new Host();
    host.context.mode = "tui";
    host.context.sessionModes = {
      getState: () => ({ goal: { status: "inactive" } }),
      set: async () => ({ ok: false, code, message: "Native " + code }),
    };
    await host.command("super-plan", "Plan the import");
    expect(host.submitted).toBeUndefined();
    expect(host.warnings).toEqual(["SUPER Plan: Native " + code]);
  });

  test("routes accepted terminal spellings through the canonical command and preserves the arguments", () => {
    const host = new Host();
    host.context.mode = "tui";
    for (const [text, expected] of [
      ["SUPER-PLAN Keep Case", "/super-plan ultrathink Keep Case"],
      ["  /SuPeR-pLaN orchestrate Keep Case", "/super-plan orchestrate Keep Case"],
      ["super-plan: Compare A:B", "/super-plan ultrathink : Compare A:B"],
      ["super-plan. jevify Keep Case", "/super-plan . jevify Keep Case"],
    ]) {
      expect(host.emit("input", { text, source: "interactive" })).toEqual({ text: expected });
    }
    for (const text of ["super-plan.md", "super-plan./notes", "/super-plan/notes", "`SUPER-PLAN`",
      "> super-plan: quoted", "Do not use super-plan: Keep Case", "/skill:super-plan Keep Case"]) {
      expect(host.emit("input", { text, source: "interactive" })).toBeUndefined();
    }
  });

  test("an inactive result or a changed session cannot dispatch the request", async () => {
    for (const stale of [false, true]) {
      const host = new Host();
      host.context.mode = "tui";
      host.context.sessionModes = {
        getState: () => ({ goal: { status: "inactive" } }),
        set: async () => {
          if (stale) host.sessionId = "another-session";
          return { ok: true, changed: false, state: {
            goal: { status: "inactive" }, plan: { status: stale ? "active" : "inactive" },
          } };
        },
      };
      await host.command("super-plan", "Plan the import");
      expect(host.submitted).toBeUndefined();
    }
  });

  test("a surface without mode control keeps the planning-only skill route", async () => {
    const host = new Host();
    host.context.mode = "rpc";
    host.context.sessionModes = {
      getState: () => ({ goal: { status: "inactive" } }),
      set: async () => { throw new Error("RPC mode control is unavailable even when the host exposes a stub"); },
    };
    await host.command("super-plan", "Return a plan only");
    expect(host.submitted).toBe("super-plan ultrathink\n\nReturn a plan only");
    expect(host.entries).toEqual([]);
    expect(host.warnings).toEqual([]);
    const prepared = host.prepare(host.submitted!, "extension");
    expect(prepared?.message?.content).toContain(skillDirectory("super-plan"));
  });

  test("disabled workflows keep ordinary input and child commands cannot enter planning", async () => {
    for (const child of [false, true]) {
      const host = new Host();
      host.context.mode = "tui";
      if (child) host.context.agent.kind = "sub";
      else host.flags.set("super-workflows-disabled", true);
      host.context.sessionModes = {
        getState: () => ({ goal: { status: "inactive" } }),
        set: async () => { throw new Error("Unexpected mode transition"); },
      };
      await host.command("super-plan", "Plan the import");
      if (child) expect(host.submitted).toBeUndefined();
      else expect(host.submitted).toBe("super-plan\n\nPlan the import");
    }
  });
});

describe("Native SUPER session behavior", () => {
  async function activeGoalHost() {
    const fixture = await asyncGoalHost();
    const { jobs, modes, submitInTerminal, start } = fixture;
    jobs.running.length = 0;
    submitInTerminal(modes.goal.objective);
    start("goal-A");
    return fixture;
  }

  const finalReply = { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "The goal is unfinished." }] };
  const nativeAdmission = (timestamp: number) =>
    ({ role: "custom", customType: "goal-continuation", attribution: "agent", display: false, timestamp });
  const toolResult = (id: string, text: string) =>
    ({ role: "toolResult", toolName: "read", toolCallId: id, isError: false, content: [{ type: "text", text }] });

  function endTurn(host: Host, messages: readonly Record<string, unknown>[], recovering = false) {
    const result = host.emit("session_stop", {
      messages, stop_hook_active: recovering, signal: new AbortController().signal,
    });
    const willContinue = typeof result === "object" && result !== null && "continue" in result && result.continue === true;
    host.emit("agent_end", { messages, willContinue });
    if (willContinue && "additionalContext" in result && typeof result.additionalContext === "string") return result.additionalContext;
  }

  test("a tool-free native goal turn queues recovery without looping on a second tool-free reply", async () => {
    const { host, prepare, gate } = await activeGoalHost();
    const oldResult = toolResult("old", "Earlier proof");
    const ordinary = { role: "user", attribution: "user", timestamp: 1 };
    host.emit("agent_start");
    host.emit("message_start", { message: ordinary });
    expect(endTurn(host, [ordinary, finalReply])).toBeUndefined();

    host.flags.set("super-continuation-disabled", true);
    const disabled = nativeAdmission(2);
    host.emit("agent_start");
    host.emit("message_start", { message: disabled });
    expect(endTurn(host, [disabled, finalReply])).toBeUndefined();

    host.flags.set("super-continuation-disabled", false);
    const admission = nativeAdmission(3);
    host.emit("agent_start");
    host.emit("message_start", { message: admission });
    const context = endTurn(host, [oldResult, admission, finalReply]);
    expect(context).toBeDefined();
    const recovery = { ...nativeAdmission(4), customType: "session-stop-continuation", content: context };
    host.emit("agent_start");
    gate(prepare([admission, finalReply, recovery]));
    host.emit("message_start", { message: recovery });
    expect(endTurn(host, [admission, finalReply, recovery, finalReply], true)).toBeUndefined();
  });

  test("only the repeated native trace needs a recovery, not new tool results", async () => {
    const { host } = await activeGoalHost();
    const settle = (timestamp: number, finding: string) => {
      const admission = nativeAdmission(timestamp);
      const id = `call-${timestamp}`;
      const input = { path: "handoff.md" };
      const lookup = { role: "assistant", content: [{ type: "toolCall", id, name: "read", arguments: input }] };
      host.emit("agent_start");
      host.emit("message_start", { message: admission });
      host.emit("tool_execution_start", { toolName: "read", toolCallId: id, args: input });
      const result = {
        ...toolResult(id, finding),
        details: { readTarget: input, displayContent: { text: finding, startLine: 1 } },
      };
      host.emit("message_start", { message: result });
      host.emit("message_end", { message: result });
      return endTurn(host, [admission, lookup, result, finalReply]);
    };
    expect(settle(1, "Needs verification")).toBeUndefined();
    expect(settle(2, "Verified")).toBeUndefined();
    expect(settle(3, "Verified")).toBeDefined();
  });

  async function asyncGoalHost() {
    let enabled = true;
    let terminalInput: ((data: string) => undefined) | undefined;
    let stamp = 100;
    let gate: ((context: { messages: Record<string, unknown>[] }, redact: (text: string) => string) =>
      { stop: true; reason: string } | undefined) | undefined;
    let gateHost = true;
    const host = new Host(".", () => ({
      enabled: () => enabled,
      submitsInput: data => data === "\r",
      installGate: (_ctx, installed) => {
        if (!gateHost) return;
        gate = installed;
        return () => { gate = undefined; };
      },
    }));
    const modes = {
      goal: { status: "active" as const, objective: "super finish both parts" },
      plan: { status: "inactive" as const },
      loop: { status: "inactive" as const },
    };
    const jobs = { running: [{}], delivery: { queued: 0, delivering: false, pendingJobIds: [] } };
    host.context.mode = "tui";
    host.context.isIdle = () => true;
    host.context.hasPendingMessages = () => false;
    host.context.ui.getEditorText = () => "";
    host.context.ui.onTerminalInput = handler => {
      terminalInput = handler;
      return () => { terminalInput = undefined; };
    };
    host.context.getAsyncJobSnapshot = () => jobs;
    const modeApi: NonNullable<SuperContext["sessionModes"]> = {
      getState: () => modes,
      set: async () => ({ ok: false, code: "busy", message: "The open run still owns this goal." }),
    };
    host.context.sessionModes = modeApi;
    const restore = async () => { await host.emit("session_start"); };
    await restore();
    const start = (id: string) => {
      host.context.sessionModes = undefined; // The goal does not exist until native command handling.
      host.emit("input", { text: modes.goal.objective, source: "interactive" });
      host.context.sessionModes = modeApi;
      host.emit("goal_updated", { goal: { id, ...modes.goal } });
      host.emit("before_agent_start", { prompt: modes.goal.objective, systemPrompt: [] });
    };
    const saveTodos = (status: string) => host.entries.push({
      type: "custom", customType: "user_todo_edit", data: { phases: [{ tasks: [{ status }] }] },
    });
    const begin = () => host.emit("agent_start");
    const finish = (currentTools: readonly Record<string, unknown>[] = [], awaitingAsyncWork = true,
      earlier: readonly Record<string, unknown>[] = []) => {
      const reply = { ...finalReply, timestamp: ++stamp };
      for (const message of [...currentTools, reply]) {
        host.emit("message_start", { message });
        host.emit("message_end", { message });
      }
      host.emit("agent_end", { messages: [...earlier, ...currentTools, reply], awaitingAsyncWork });
    };
    const stop = (currentTools?: readonly Record<string, unknown>[], awaitingAsyncWork?: boolean) => {
      begin();
      finish(currentTools, awaitingAsyncWork);
    };
    const submitInTerminal = (text: string) => {
      host.context.ui.getEditorText = () => text;
      terminalInput?.("\r");
      host.context.ui.getEditorText = () => "";
    };
    const recoveryMessage = () => {
      const sent = host.asides.at(-1);
      if (!sent) throw new Error("No recovery was sent");
      return { role: "custom", ...sent };
    };
    // OMP's order for one request: context hooks, conversion to provider messages, then the gate.
    const prepare = (messages: Record<string, unknown>[]) => {
      const projected = (host.emit("context", { messages }) as { messages?: Record<string, unknown>[] } | undefined)?.messages ?? messages;
      return toProvider(projected);
    };
    const callGate = (provider: Record<string, unknown>[], redact = (text: string) => text) => gate?.({ messages: provider }, redact);
    return { host, restore, start, saveTodos, stop, modes, jobs, begin, finish, submitInTerminal, recoveryMessage,
      withoutGate: () => { gateHost = false; },
      prepare,
      gate: callGate,
      // The run the last wake started: its request passes the gate and the model answers it.
      deliver: () => {
        const wake = recoveryMessage();
        begin();
        callGate(prepare([{ ...finalReply, timestamp: 1 }, wake]));
        host.emit("message_start", { message: wake });
        finish();
        host.entries.push({ type: "custom_message", ...host.asides.at(-1)! });
      },
      setEnabled: (value: boolean) => { enabled = value; } };
  }

  test("one background recovery per owned goal, including a replay of its delivered journal entry", async () => {
    const { host, start, saveTodos, stop, modes, deliver } = await asyncGoalHost();
    start("goal-A");
    saveTodos("pending");
    stop();
    deliver();
    stop();
    expect(host.asides.map(entry => entry.details.goalId)).toEqual(["goal-A"]);
    host.entries.push(
      { type: "mode_change", mode: "goal", data: { goal: { id: "goal-A", ...modes.goal } } },
    );
    host.emit("goal_updated", { goal: null });
    start("goal-B");
    saveTodos("pending");
    stop();
    expect(host.asides.map(entry => entry.details.goalId)).toEqual(["goal-A", "goal-B"]);
    const reopened = await asyncGoalHost();
    reopened.host.entries = host.entries.slice(0, host.entries.findIndex(entry => (entry.data as { goalId?: string } | undefined)?.goalId === "goal-B"));
    await reopened.restore();
    reopened.stop();
    expect(reopened.host.asides).toEqual([]);
  });

  test("background recovery leaves explicit waiting, pending input, settled TODOs and stopped goals alone", async () => {
    const { host, start, saveTodos, stop, jobs, setEnabled } = await asyncGoalHost();
    start("goal-A");
    saveTodos("completed");
    stop();
    saveTodos("pending");
    stop([{ ...toolResult("wait", "Waiting for the job."), toolName: "wait" }]);
    host.context.ui.getEditorText = () => "operator draft";
    stop();
    host.context.ui.getEditorText = () => "";
    jobs.delivery.queued = 1;
    stop();
    jobs.delivery.queued = 0;
    stop([finalReply], false);
    host.flags.set("super-continuation-disabled", true);
    stop();
    host.flags.set("super-continuation-disabled", false);
    setEnabled(false);
    stop();
    setEnabled(true);
    await host.command("stop-continuation");
    stop();
    expect(host.asides).toEqual([]);
  });

  test("background recovery inherits the current checklist and ignores old or rejected waits", async () => {
    const earlier = { ...toolResult("old-wait", "Previous wait."), toolName: "wait" };
    const rejected = { ...toolResult("rejected-wait", "Wait not admitted."), toolName: "wait", isError: true };
    for (const scenario of [{ current: [], earlier: [earlier] }, { current: [rejected], earlier: [] }]) {
      const { host, start, saveTodos, begin, finish } = await asyncGoalHost();
      saveTodos("pending");
      start("goal-A");
      begin();
      finish(scenario.current, true, scenario.earlier);
      expect(host.asides.map(entry => entry.details.goalId)).toEqual(["goal-A"]);
    }
  });

  test("a submitted stop prevents recovery even before the command handler runs", async () => {
    const { host, start, saveTodos, begin, finish, submitInTerminal } = await asyncGoalHost();
    start("goal-A");
    saveTodos("pending");
    begin();
    submitInTerminal("/stop-continuation");
    finish();
    expect(host.asides).toEqual([]);
  });

  // Mirrors OMP's provider conversion: a hidden custom message becomes a developer turn that
  // keeps its content array; string content is wrapped in a new text block.
  function toProvider(messages: Record<string, unknown>[]) {
    return messages.map(message => message.role === "custom"
      ? { role: "developer", attribution: message.attribution,
        content: typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content }
      : message);
  }
  const providerText = (messages: Record<string, unknown>[]) => JSON.stringify(messages);
  const recoveryText = "This is a one-time recovery turn";
  const staleStop = { stop: true as const, reason: "SUPER background recovery is no longer current" };
  const receipts = (entries: readonly { customType?: string; data?: unknown }[]) =>
    entries.filter(entry => entry.customType === "omp-super:goal-async-recovery-delivered").map(entry => (entry.data as { attempt?: string }).attempt);
  const reopenSends = async (entries: readonly Record<string, unknown>[]) => {
    const reopened = await asyncGoalHost();
    reopened.host.entries = [...entries] as typeof reopened.host.entries;
    await reopened.restore();
    reopened.start("goal-A");
    reopened.stop();
    return reopened.host.asides.length;
  };
  // OMP's message for a request a pre-model gate stopped.
  const gateStopReply = { role: "assistant", stopReason: "aborted", content: [{ type: "text", text: "" }],
    usage: { totalTokens: 0 }, timestamp: 50 };

  async function wokenGoal() {
    const goal = await asyncGoalHost();
    goal.start("goal-A");
    goal.saveTodos("pending");
    goal.stop();
    const reply = { ...finalReply, timestamp: 1 };
    return { ...goal, reply, wake: goal.recoveryMessage() };
  }

  test("the instruction reaches only a request the main model-call gate admits", async () => {
    const { host, prepare, gate, reply, wake } = await wokenGoal();
    expect(JSON.stringify(host.asides[0])).not.toContain(recoveryText);
    const provider = prepare([reply, wake]);
    // Context hooks also serve side requests (/btw), which have no gate: they see only the marker.
    expect(providerText(provider)).not.toContain(recoveryText);
    expect(gate(provider)).toBeUndefined();
    expect(providerText(provider)).toContain(recoveryText);
  });

  test("the gate applies the host's redaction and finds the attempt after a redacting copy", async () => {
    const { prepare, gate, reply, wake } = await wokenGoal();
    const provider = prepare([reply, wake]);
    // OMP's redaction copies a changed text block by spreading it.
    const content = provider[1].content as Record<PropertyKey, unknown>[];
    provider[1] = { ...provider[1], content: content.map(block => ({ ...block, text: String(block.text).replace("checkpoint", "#SECRET#") })) };
    expect(gate(provider, text => text.replaceAll("background work", "#SECRET#"))).toBeUndefined();
    expect(providerText(provider)).toContain(recoveryText);
    expect(providerText(provider)).not.toContain("background work");
  });

  test("the gate leaves text that quotes the instruction or the marker alone", async () => {
    const { gate, reply, wake, submitInTerminal, prepare } = await wokenGoal();
    const quoted = () => ({ role: "user", timestamp: 0, content: "Explain this: The active SUPER goal yielded with open TODOs while background work is still running. This is a one-time recovery turn. Superkit background-recovery checkpoint; it carries no instruction." });
    const alone = [reply, quoted()];
    expect(gate(alone)).toBeUndefined();
    expect(alone).toEqual([reply, quoted()]);
    const provider = prepare([quoted(), reply, wake]);
    submitInTerminal("/stop-continuation");
    expect(gate(provider)).toEqual(staleStop);
    expect(provider[0]).toEqual(quoted());
  });

  test("the gate stops a recovery invalidated after its context pass", async () => {
    for (const command of ["/stop-continuation", "/superstack"]) {
      const { host, prepare, gate, reply, wake, submitInTerminal } = await wokenGoal();
      const provider = prepare([reply, wake]);
      submitInTerminal(command);
      expect(gate(provider)).toEqual(staleStop);
      expect(receipts(host.entries)).toEqual([]);
    }
  });

  test("an unrelated context pass between the main context pass and its gate cannot admit a stale recovery", async () => {
    const { prepare, gate, reply, wake, submitInTerminal } = await wokenGoal();
    const provider = prepare([reply, wake]);
    // A side request snapshots history; even one holding the marker gets no instruction.
    const side = prepare([reply, wake, { role: "user", content: "side question" }]);
    expect(providerText(side)).not.toContain(recoveryText);
    submitInTerminal("/stop-continuation");
    expect(gate(provider)).toEqual(staleStop);
    expect(gate(prepare([reply, { role: "user", content: "side question" }]))).toBeUndefined();
  });

  test("a stale recovery is withdrawn from a request that carries any other turn-driving input", async () => {
    const others = [
      { role: "custom", customType: "skill-prompt", attribution: "user", content: "Run the skill." },
      { role: "custom", customType: "irc:incoming", attribution: "agent", content: "Peer message." },
      { role: "custom", customType: "async-result", display: true, attribution: "agent", content: "Native result." },
      { role: "user", content: "operator steering" },
      // OMP's approved-plan execution and manual resume prompts are synthetic but await a reply.
      { role: "user", content: "Execute the approved plan.", synthetic: true },
      // A hidden custom message sent with triggerTurn starts a turn too.
      { role: "custom", customType: "extension-prompt", display: false, attribution: "agent", content: "Hidden prompt." },
    ];
    for (const other of others) {
      for (const before of [false, true]) {
        const { prepare, gate, reply, wake, submitInTerminal } = await wokenGoal();
        // Invalidated after the context pass, the case the context hook cannot see. OMP queues
        // a wake that loses the dispatch race behind the prompt that won it.
        const provider = prepare(before ? [reply, other, wake] : [reply, wake, other]);
        submitInTerminal("/stop-continuation");
        expect(gate(provider)).toBeUndefined();
        expect(providerText(provider)).not.toContain("background-recovery checkpoint");
        expect(providerText(provider)).toContain(String(other.content));
      }
    }
  });

  test("a job result or user prompt OMP journaled before its request keeps that request alive", async () => {
    const drivers = [
      // OMP journals a folded job delivery before the request; a retry resends it before or after the wake.
      { role: "custom", customType: "async-result", display: true, attribution: "agent", content: "Native result.", timestamp: 44 },
      // OMP resumes a journaled, unanswered skill prompt; the wake can be steered in behind it.
      { role: "custom", customType: "skill-prompt", display: true, attribution: "user", content: "Run the skill.", timestamp: 45 },
    ];
    for (const driver of drivers) {
      for (const [before, stale] of [[false, true], [true, true], [true, false]]) {
        const { host, prepare, gate, reply, wake, submitInTerminal } = await wokenGoal();
        host.entries.push({ type: "custom_message", ...driver, timestamp: new Date(driver.timestamp).toISOString() });
        const provider = prepare(before ? [reply, driver, wake] : [reply, wake, driver]);
        if (stale) submitInTerminal("/stop-continuation");
        expect(gate(provider)).toBeUndefined();
        expect(providerText(provider)).toContain(driver.content);
        expect(providerText(provider)).not.toContain(recoveryText);
        expect(providerText(provider)).not.toContain("background-recovery checkpoint");
        expect(receipts(host.entries)).toEqual([]);
      }
    }
  });

  test("only history and advisor cards beside a stale recovery let the gate stop its request", async () => {
    const passive: Record<string, unknown>[] = [
      // A preserved advisor card is visible but never starts a turn.
      { role: "custom", customType: "advisor", display: true, attribution: "agent", content: "Advisor note.", timestamp: 42 },
      { role: "bashExecution", command: "ls", output: "", timestamp: 43 },
    ];
    // Rows recorded without a turn look like a job result OMP journaled before retrying its
    // request, so the stale placeholder is withdrawn and the request is left to run.
    const ambiguous: Record<string, unknown>[] = [
      { role: "custom", customType: "tan-result", display: false, attribution: "agent", content: "Tangent finished.", timestamp: 40 },
      { role: "custom", customType: "todo-error-reminder", display: false, content: "Fix the todo payload.", timestamp: 41 },
    ];
    for (const row of [...passive, ...ambiguous]) {
      const { host, prepare, gate, reply, wake, submitInTerminal } = await wokenGoal();
      host.entries.push(row.role === "custom"
        ? { type: "custom_message", ...row, timestamp: new Date(Number(row.timestamp)).toISOString() }
        : { type: "message", message: row });
      const provider = prepare([reply, row, wake]);
      submitInTerminal("/stop-continuation");
      expect(gate(provider)).toEqual(passive.includes(row) ? staleStop : undefined);
      expect(providerText(provider)).not.toContain(recoveryText);
    }
  });

  test("an attempt invalidated before its context pass leaves the allowance unspent, across reopen", async () => {
    const { host, prepare, gate, reply, wake, submitInTerminal, stop } = await wokenGoal();
    submitInTerminal("operator steering");
    const steer = { role: "user", content: "operator steering" };
    const provider = prepare([reply, wake, steer]);
    expect(gate(provider)).toBeUndefined();
    expect(providerText(provider)).not.toContain(recoveryText);
    expect(providerText(provider)).toContain("operator steering");
    // OMP journals the gated input; without a delivery receipt it spends nothing.
    host.entries.push({ type: "custom_message", ...host.asides[0] });
    host.emit("message_start", { message: wake });
    stop();
    expect(host.asides.map(entry => entry.details.goalId)).toEqual(["goal-A", "goal-A"]);
    expect(host.asides[1].details.attempt).not.toBe(wake.details.attempt);
    const journal = host.entries.slice(0, host.entries.length);
    expect(await reopenSends(journal)).toBe(1);
    const receipt = { type: "custom", customType: "omp-super:goal-async-recovery-delivered", data: { ...wake.details } };
    expect(await reopenSends([...journal, receipt])).toBe(0);
  });

  test("a request the gate filled spends the allowance whatever becomes of it", async () => {
    const replies = [
      // A later host gate stops the request: an empty reply with no usage.
      gateStopReply,
      // An interrupted first tool call: OMP drops the incomplete block.
      { role: "assistant", stopReason: "aborted", content: [], usage: { totalTokens: 0 }, timestamp: 53 },
      // Esc after a whitespace-only first delta.
      { role: "assistant", stopReason: "aborted", content: [{ type: "text", text: "\n" }], usage: { totalTokens: 0 }, timestamp: 54 },
    ];
    for (const answer of replies) {
      const { host, prepare, gate, reply, wake, begin, stop } = await wokenGoal();
      begin();
      expect(gate(prepare([reply, wake]))).toBeUndefined();
      expect(receipts(host.entries)).toEqual([wake.details.attempt]);
      host.emit("message_start", { message: wake });
      host.emit("message_end", { message: answer });
      host.emit("agent_end", { messages: [reply, wake, answer] });
      host.entries.push({ type: "custom_message", ...host.asides[0] });
      stop();
      expect(host.asides).toHaveLength(1);
      expect(await reopenSends(host.entries)).toBe(0);
    }
  });

  test("an attempt a host gate or hook kept from this gate stays pending and unspent", async () => {
    for (const lostTag of [false, true]) {
      const { host, prepare, gate, reply, wake, begin, stop } = await wokenGoal();
      begin();
      // An earlier host gate (the cost cap) stops before Superkit's gate runs, or a later
      // context hook that deep-copies its messages drops the attempt's tag.
      if (lostTag) {
        const provider = structuredClone(prepare([reply, wake]));
        expect(gate(provider)).toBeUndefined();
        expect(providerText(provider)).not.toContain(recoveryText);
      }
      host.emit("message_start", { message: wake });
      const answer = lostTag ? { ...finalReply, usage: { totalTokens: 9 }, timestamp: 55 } : gateStopReply;
      host.emit("message_end", { message: answer });
      host.emit("agent_end", { messages: [reply, wake, answer], awaitingAsyncWork: true });
      host.entries.push({ type: "custom_message", ...host.asides[0] });
      expect(receipts(host.entries)).toEqual([]);
      // No second attempt in this session, so a stopping gate cannot loop; a reopened one may retry.
      stop();
      expect(host.asides).toHaveLength(1);
      expect(await reopenSends(host.entries)).toBe(1);
    }
  });

  test("a delivered recovery keeps the goal's single allowance", async () => {
    const { host, prepare, gate, reply, wake, stop, begin, submitInTerminal } = await wokenGoal();
    begin();
    expect(gate(prepare([reply, wake]))).toBeUndefined();
    host.emit("message_start", { message: wake });
    const answer = { ...finalReply, usage: { totalTokens: 12 }, timestamp: 60 };
    host.emit("message_end", { message: answer });
    host.entries.push({ type: "custom_message", ...host.asides[0] });
    // A later request of the run prepares the delivered attempt; going stale before its gate
    // withdraws it but does not return an allowance the model already used.
    const later = prepare([reply, wake, answer]);
    submitInTerminal("/superstack");
    expect(gate(later)).toBeUndefined();
    expect(providerText(later)).not.toContain("background-recovery checkpoint");
    host.emit("agent_end", { messages: [reply, wake, answer], awaitingAsyncWork: true });
    expect(receipts(host.entries)).toEqual([wake.details.attempt]);
    stop();
    expect(host.asides).toHaveLength(1);
  });

  test("an automatic retry carries a current recovery and withdraws a stale one beside new input", async () => {
    for (const steered of [false, true]) {
      const { host, prepare, gate, reply, wake, begin, submitInTerminal } = await wokenGoal();
      begin();
      expect(gate(prepare([reply, wake]))).toBeUndefined();
      host.emit("message_start", { message: wake });
      host.entries.push({ type: "custom_message", ...host.asides[0] });
      // A retryable error without output: OMP drops it, reports a continuing loop end, retries.
      const failed = { role: "assistant", stopReason: "error", content: [], usage: { totalTokens: 0 }, timestamp: 51 };
      host.emit("message_end", { message: failed });
      host.emit("agent_end", { messages: [reply, wake, failed], willContinue: true });
      begin();
      if (!steered) {
        const retried = prepare([reply, wake]);
        expect(gate(retried)).toBeUndefined();
        expect(providerText(retried)).toContain(recoveryText);
      } else {
        // The operator steers during the backoff; OMP adds the steer to the retried request.
        const steer = { role: "user", content: "operator steering" };
        const retried = prepare([reply, wake, steer]);
        submitInTerminal("operator steering");
        expect(gate(retried)).toBeUndefined();
        expect(providerText(retried)).not.toContain("background-recovery checkpoint");
        expect(providerText(retried)).toContain("operator steering");
      }
      expect(receipts(host.entries)).toEqual([wake.details.attempt]);
      expect(host.asides).toHaveLength(1);
    }
  });

  test("a standalone marker and one beside other input never share serialized bytes", async () => {
    // Append-only context reuses an earlier provider message whose bytes match, tag included.
    // OMP redacts before that comparison; a rule can replace the whole attempt text.
    const { prepare, reply, wake } = await wokenGoal();
    const redacted = (messages: Record<string, unknown>[]) => JSON.stringify((messages[1].content as { text: string }[])
      .map(block => ({ ...block, text: block.text.replace(/^Superkit background-recovery checkpoint.*$/, "#REDACTED#") })));
    const alone = prepare([reply, wake]);
    const beside = prepare([reply, wake, { role: "user", content: "operator steering" }]);
    expect(redacted(alone)).not.toBe(redacted(beside));
  });

  test("a delivered recovery continues its own tool loop and leaves later work alone", async () => {
    const { host, prepare, gate, reply, wake, begin } = await wokenGoal();
    begin();
    expect(gate(prepare([reply, wake]))).toBeUndefined();
    host.emit("message_start", { message: wake });
    const call = (timestamp: number) => ({ role: "assistant", stopReason: "toolUse", timestamp,
      content: [{ type: "toolCall", id: `call-${timestamp}`, name: "read", arguments: {} }] });
    const result = (timestamp: number) => ({ role: "toolResult", toolName: "read", toolCallId: `call-${timestamp - 1}`, content: "x", timestamp });
    const own = prepare([reply, wake, call(60), result(61)]);
    expect(gate(own)).toBeUndefined();
    expect(providerText(own)).toContain(recoveryText);
    // The recovery yields; a later request starts with a job result, or with a host reminder OMP
    // appends without an input event, and its reply calls a tool.
    const answer = { ...finalReply, timestamp: 62 };
    for (const driver of [
      { role: "custom", customType: "async-result", display: true, attribution: "agent", content: "Native result.", timestamp: 63 },
      { role: "developer", attribution: "agent", content: [{ type: "text", text: "Leftover processes." }], timestamp: 63 },
    ]) {
      const later = prepare([reply, wake, call(60), result(61), answer, driver, call(64), result(65)]);
      expect(gate(later)).toBeUndefined();
      expect(providerText(later)).not.toContain(recoveryText);
      expect(providerText(later)).not.toContain("background-recovery checkpoint");
    }
  });

  test("a wake no run took stays pending in the session and settles from the journal on reload", async () => {
    const { host, stop, start } = await wokenGoal();
    // Esc during OMP's preflight cancels the dispatch, or OMP still holds it in a hidden queue.
    stop();
    expect(host.asides).toHaveLength(1);
    expect(receipts(host.entries)).toEqual([]);
    expect(await reopenSends(host.entries)).toBe(1);
    // OMP can reload the same journal in this process; the replaced session settles it the same way.
    await host.emit("session_switch");
    // This harness's journal has no native goal record; restart it as reopenSends does.
    start("goal-A");
    stop();
    expect(host.asides).toHaveLength(2);
  });

  test("a bare continuation cannot promote a wake journaled without a turn", async () => {
    const { host, prepare, gate, reply, wake } = await wokenGoal();
    // OMP downgraded the send to a silent append; an integration then continues the context.
    host.entries.push({ type: "custom_message", ...host.asides[0] });
    const provider = prepare([reply, wake]);
    expect(gate(provider)).toEqual(staleStop);
    expect(providerText(provider)).not.toContain(recoveryText);
    expect(receipts(host.entries)).toEqual([]);
  });

  test("a wake restored by a rolled-back session switch is stopped when it drains alone", async () => {
    const { host, prepare, gate, reply, wake } = await wokenGoal();
    // OMP announces the switch, the switch fails, and OMP restores the old queue.
    await host.emit("session_switch");
    const provider = prepare([reply, wake]);
    expect(gate(provider)).toEqual(staleStop);
    expect(providerText(provider)).not.toContain(recoveryText);
    expect(receipts(host.entries)).toEqual([]);
  });

  test("a wake journaled without a turn is withdrawn beside the next request's input", async () => {
    const { host, prepare, gate, reply, wake, stop } = await wokenGoal();
    // An abort during context replacement downgrades OMP's send to a silent append.
    const appended = { ...wake, timestamp: 30 };
    host.entries.push({ type: "custom_message", ...host.asides[0], timestamp: new Date(30).toISOString() });
    const provider = prepare([reply, appended, { role: "user", content: "operator prompt", timestamp: 31 }]);
    expect(gate(provider)).toBeUndefined();
    expect(providerText(provider)).not.toContain("background-recovery checkpoint");
    expect(receipts(host.entries)).toEqual([]);
    stop();
    expect(host.asides).toHaveLength(2);
    expect(await reopenSends(host.entries.slice(0, -1))).toBe(1);
  });

  test("a journal from releases that recorded the whole instruction keeps its allowance spent", async () => {
    const { host, reply, wake } = await wokenGoal();
    void reply;
    const legacy = { type: "custom_message", ...host.asides[0], content: "The active SUPER goal yielded with open TODOs while background work is still running. This is a one-time recovery turn, not a job result or new user authorization.\nDo the next authorized unfinished step now only if it can proceed independently of the running work. Respect the user's scope and TODO order. Use existing evidence; never rerun, cancel, or collect an unfinished job early. If only pending work remains, yield to OMP's normal result delivery rather than reporting partial work as finished." };
    expect(wake.details.goalId).toBe("goal-A");
    expect(await reopenSends([...host.entries, legacy])).toBe(0);
  });

  test("historical markers and instructions never reach a later request", async () => {
    const { prepare, gate, reply, wake, submitInTerminal } = await wokenGoal();
    submitInTerminal("operator steering");
    const later = { ...finalReply, timestamp: 2 };
    const job = { role: "custom", customType: "async-result", attribution: "agent", content: "Native result." };
    // Releases before the inert marker journaled the whole instruction.
    const legacy = { role: "custom", customType: "retired-extension-message", display: false, attribution: "agent",
      content: "The active SUPER goal yielded with open TODOs while background work is still running. This is a one-time recovery turn, not a job result or new user authorization.\nDo the next authorized unfinished step now only if it can proceed independently of the running work. Respect the user's scope and TODO order. Use existing evidence; never rerun, cancel, or collect an unfinished job early. If only pending work remains, yield to OMP's normal result delivery rather than reporting partial work as finished." };
    const provider = prepare([reply, wake, later, legacy, job]);
    expect(providerText(provider)).not.toContain(recoveryText);
    expect(providerText(provider)).not.toContain("background-recovery checkpoint");
    expect(gate(provider)).toBeUndefined();
  });

  test("without a reachable model-call gate the native result is left to wake the run", async () => {
    const { host, start, saveTodos, stop, restore, withoutGate } = await asyncGoalHost();
    withoutGate();
    await restore();
    start("goal-A");
    saveTodos("pending");
    stop();
    expect(host.asides).toEqual([]);
  });

  test("activation and model changes retain the single shipped SUPER policy", () => {
    const body = readFileSync(new URL("../../skills/super/SKILL.md", import.meta.url), "utf8").split("<super-mode>")[1].split("</super-mode>")[0];
    for (const id of ["gpt-6-astra", "claude-opus-5", undefined]) {
      const host = new Host();
      host.context.model = id === undefined ? undefined : { id };
      expect(host.prepare("super perform the assigned task")!.systemPrompt[2]).toBe(`<omp-super-policy>\n<super-mode>${body}</super-mode>\n</omp-super-policy>`);
      host.context.model = { id: "gpt-6-astra" };
      expect(host.prepare("continue")!.systemPrompt[2]).toBe(`<omp-super-policy>\n<super-mode>${body}</super-mode>\n</omp-super-policy>`);
    }
  });
  test("registered SUPER commands select their workflow and native mode", async () => {
    for (const [name, keyword] of [
      ["super", ""], ["super-plan", "ultrathink"],
      ["super-run", "orchestrate"], ["super-research", "workflowz"], ["super-graph", "workflowz"],
    ]) {
      const host = new Host();
      await host.command(name, "the requested task");
      const text = keyword ? `${name} ${keyword}\n\nthe requested task` : `${name} the requested task`;
      expect(host.submitted).toBe(text);
      const result = host.prepare(text, "extension");
      expect(result?.systemPrompt.some(block => block.startsWith("<omp-super-policy>"))).toBe(name !== "super-graph");
      if (keyword) {
        expect(superRequest(text).workflow).toBe(name);
        expect(result?.message?.content).toContain(`<omp-${name}-pointer>`);
        expect(result?.message?.content).toContain(join(skillDirectory(name), "SKILL.md"));
      } else {
        expect(result?.message).toBeUndefined();
      }
    }
  });

  test("native workflow defaults are idempotent and preserve explicit native choices", () => {
    for (const [text, connected] of [
      ["/super-plan", "/super-plan ultrathink"],
      ["super-plan task", "super-plan ultrathink task"],
      ["super-run task", "super-run orchestrate task"],
      ["super-research task", "super-research workflowz task"],
      ["super-graph task", "super-graph workflowz task"],
      ["/super-research ```\nsource", "/super-research workflowz ```\nsource"],
      ["/super-run workflowz task", "/super-run workflowz task"],
      ["/super-run use workflowz.", "/super-run use workflowz."],
      ["/super-run use workflowz.ts", "/super-run orchestrate use workflowz.ts"],
      ["/super-plan jevify task", "/super-plan jevify task"],
      ["/super-run don't use orchestrate", "/super-run don't use orchestrate"],
    ]) {
      const host = new Host();
      for (const source of ["interactive", "rpc"]) {
        const expected = source === "interactive" && text.startsWith("super-plan ") ? "/" + connected : connected;
        expect(host.emit("input", { text, source })).toEqual({ text: expected });
        expect(host.emit("input", { text: expected, source })).toEqual({ text: expected });
      }
    }
  });

  test("native workflow defaults do not activate from references, child briefs or disabled workflows", () => {
    for (const text of ["Explain super-plan", "`super-plan`", "> super-plan task", "super-plan.md", "[REPORT] super-plan", "super-plan계열 설명", "/skill:super-plan"]) {
      const host = new Host();
      expect(host.emit("input", { text, source: "rpc" })).toBeUndefined();
    }
    for (const text of ["Explain /super-plan", "`/super-plan`", "> super-plan task", "super-plan.md", "/super-plan/notes.md", "super-plan./notes.md", "super-planner task", "super-plan계열 설명"]) {
      expect(new Host().prepare(text, "rpc")).toBeUndefined();
    }
    const host = new Host();
    expect(host.emit("input", { text: "super-plan task", source: "extension" })).toBeUndefined();
    host.context.agent.kind = "sub";
    expect(host.emit("input", { text: "super-plan task", source: "rpc" })).toBeUndefined();
    host.context.agent.kind = "main";
    host.flags.set("super-workflows-disabled", true);
    expect(host.emit("input", { text: "/super-plan task", source: "rpc" })).toBeUndefined();
  });

  test("direct SUPER input enters native goal mode", () => {
    const host = new Host();
    for (const text of ["super ship the fix", "/super ship the fix", "/SUPER 사진에서 셰이더 후보를 좁혀줘.", "/super"]) {
      const result = host.emit("input", { text, source: "interactive" });
      expect(result).toEqual({ text: `/goal ${text.replace(/^\//, "")}` });
    }
    expect(host.prepare("super ship the fix")?.systemPrompt.some(block => block.startsWith("<omp-super-policy>"))).toBe(true);

    for (const text of ["Explain `/super`", "Explain /super", "What does /super-plan do?", "Read /super/notes.md", "Explain super", "Please use super-research for this task"]) {
      expect(host.emit("input", { text, source: "interactive" })).toBeUndefined();
    }
    for (const source of ["rpc", "extension"]) {
      for (const text of ["super ship the fix", "/super ship the fix"]) {
        expect(host.emit("input", { text, source })).toBeUndefined();
      }
    }
    for (const [status, enabled] of [["active", true], ["paused", false], ["budget-limited", false]]) {
      host.emit("goal_updated", { goal: { status }, state: { enabled } });
      expect(host.emit("input", { text: "super continue the existing goal", source: "interactive" })).toBeUndefined();
      expect(host.emit("input", { text: "/super continue the existing goal", source: "interactive" })).toBeUndefined();
    }
    for (const status of ["complete", "dropped", undefined]) {
      host.emit("goal_updated", { goal: status ? { status } : null, state: { enabled: false } });
      expect(host.emit("input", { text: "super start the next goal", source: "interactive" })).toEqual({ text: "/goal super start the next goal" });
    }
  });

  test("explicit specialised invocations never create a competing plain goal, including with pointers disabled", () => {
    for (const disabled of [false, true]) {
      for (const text of ["super-plan the task", "/super-run the task", "super-research the task", "super-graph the task"]) {
        const host = new Host();
        host.flags.set("super-workflows-disabled", disabled);
        const result = host.emit("input", { text, source: "interactive" }) as { text: string } | undefined;
        expect(result?.text.startsWith("/goal ") ?? false).toBe(false);
        if (disabled) expect(result).toBeUndefined();
        else expect(host.prepare(text)?.message?.content).toContain("-pointer>");
      }
    }
  });
  test("refreshes stale SUPER policy after session resume without exposing it to children", () => {
    const host = new Host();
    host.prepare("super begin", "rpc");
    host.emit("session_start");
    const blocks = ["host", "<omp-super-policy>old directive</omp-super-policy>"];
    const refreshed = host.prepare("continue", "rpc", blocks)?.systemPrompt;
    expect(refreshed).toEqual(["host", expect.stringMatching(/^<omp-super-policy>/)]);
    expect(refreshed?.[1]).not.toContain("old directive");
    host.context.agent.kind = "sub";
    expect(host.prepare("continue", "rpc", blocks)).toEqual({ systemPrompt: ["host"] });
  });
  test("quoted keywords, pointer blocks, skill-name-only commands and extension input cannot arm SUPER", () => {
    const host = new Host();
    for (const text of ["ordinary task", "/skill:super-plan", "`super`", "``super``", "```js\nsuper\n```", "~~~\nsuper\n~~~", "```\nsuper", "<omp-super-research-pointer>super-research</omp-super-research-pointer>", "<super-mode>super</super-mode>", "<omp-super-reminder>super-research resume</omp-super-reminder>"]) {
      expect(host.prepare(text)).toBeUndefined();
    }
    expect(host.prepare("super build this", "extension")).toBeUndefined();
    expect(host.entries).toHaveLength(0);
    expect(visibleSuperText("```\nsuper\n```\nsuper outside")).toContain("super outside");
  });

  test("non-SUPER skill commands emit installed pointers without arming SUPER or leaking into children", async () => {
    expect(new Host().commands.has("computer")).toBe(false);
    for (const name of ["browser", "debugging", "review-work", "eval-integrity", "visual-qa", "visualize", "frontend", "data-scientist", "unslop", "reflect-on-mnemopi-memory"]) {
      const host = new Host();
      expect(host.commands.has("browser")).toBe(false);
      if (name === "unslop") {
        host.skillCommands = [{ source: "skill", name: `skill:${name}`, path: join(skillDirectory(name), "SKILL.md") }];
        await host.emit("session_start");
        await host.command("superstack");
      }
      const command = name === "browser" ? "web-browser" : name;
      await host.commands.get(command)!("the assigned workflow", host.context);
      const prepared = host.prepare(host.submitted!, "extension")!;
      expect(prepared.systemPrompt).toEqual(["host", "project rules"]);
      expect(prepared.message?.content).toContain(`<omp-${name}-pointer>`);
      expect(existsSync(new URL(`../../skills/${name}/SKILL.md`, import.meta.url))).toBe(true);
      expect(host.entries.some(entry => entry.type === "custom" && entry.customType === "omp-super:state")).toBe(false);
      for (const text of ["`/" + name + "`", "open /" + name + "/SKILL.md", "Do not run /" + name, "[REPORT] /" + name]) expect(new Host().prepare(text)).toBeUndefined();
      expect(new Host().prepare(`/skill:${name} do the task`)).toBeUndefined();
      const child = new Host();
      child.context.agent.kind = "sub";
      expect(child.prepare(`/${name} the scoped work`)).toBeUndefined();
    }
  });

  test("native expanded skills activate only from user arguments, never their bodies", () => {
    for (const name of ["review-work", "super", "super-plan", "super-run", "super-research", "super-graph"]) {
      for (const args of ["", "inspect the contract", "super fix this", "inspect first\nsuper fix this", "super-plan plan this", "Explain `super-plan`", "Do not use super; inspect this", "super-graph do this"]) {
        const expanded = expandedSkill(name, args);
        const slash = `/skill:${name} ${args}`;
        for (const prompt of [expanded, expanded.replaceAll("\n", "\r\n"), slash]) {
          expect(superRequest(prompt)).toEqual({ text: args.replaceAll("\n", prompt.includes("\r\n") ? "\r\n" : "\n"), workflow: name, invocationLength: 0 });
          const host = new Host();
          const prepared = host.emit("before_agent_start", { prompt, systemPrompt: ["host"] }) as Prepared | undefined;
          const armed = args.startsWith("super ") || args.startsWith("super-plan ");
          expect(prepared?.systemPrompt.some(block => block.startsWith("<omp-super-policy>")) ?? false).toBe(armed);
          expect(host.entries).toHaveLength(armed ? 1 : 0);
          expect(prepared?.message?.content.includes("<omp-super-plan-pointer>") ?? false).toBe(args.startsWith("super-plan") && (prompt === slash || name !== "super-plan"));
          expect(prepared?.message?.content.includes("<omp-super-graph-pointer>") ?? false).toBe(args.startsWith("super-graph") && (prompt === slash || name !== "super-graph"));
          expect(host.prepare("continue")?.systemPrompt.some(block => block.startsWith("<omp-super-policy>")) ?? false).toBe(armed);
          expect(new Host().prepare(prompt, "extension")).toBeUndefined();
          const child = new Host();
          child.context.agent.kind = "sub";
          expect(child.prepare(prompt)).toBeUndefined();
        }
      }
    }
  });

  test("custom skill IDs are preserved in native skill messages", () => {
    const host = new Host();
    const name = "custom-plan";
    const directory = skillDirectory(name);
    const args = "Read this saved plan.";
    const text = `[IMPORTANT: User invoked the "${name}" skill; follow its instructions. Full skill below.]\n\nSaved plan instructions.\n\n---\n\n[Skill directory: ${directory}]\nResolve relative paths in this skill against this directory.\n\nUser: ${args}`;
    const message = { role: "custom", customType: "skill-prompt", attribution: "user",
      details: { name, path: join(directory, "SKILL.md"), args },
      content: [{ type: "text", text }, { type: "image", data: "image-bytes", mimeType: "image/png" }] };
    expect(superRequest(text)).toEqual({ text: args, workflow: name, invocationLength: 0 });
    expect(host.prepare(text, "rpc")).toBeUndefined();
    expect(host.emit("context", { messages: [message] })).toBeUndefined();
  });

  test("references, prohibitions and relayed text do not arm or emit workflow pointers", () => {
    for (const text of [
      "Explain super", "Explain /super", "What does /super-plan do?", "Please use super-research for this task",
      "check doc/super-research/notes.md, then super the fix", "Do not use tmux, but /super the fix", "don't run the old one; super the new one", "> old super-plan\n/super fix it",
      "super-plan.md", "super.md", "branch fix/super-plan-gate", "super-graph-runner", "super-research_v2", "super-run/ledger.jsonl", "read C:\\super-plan\\notes.md",
      "Do not use super; fix this normally", "Don't load super-graph or super-research", "never run super-research or any skill here",
      "> super-plan the old task", "[REPORT] worker mentioned super-research", "[worker -> parent] super-research", "Worker (abc), parent: super-research",
      'Explain "super-plan"', "Explain \u201Csuper-research\u201D", "see https://example.com/search?q=super&page=2", "https://example.com/super-plan",
    ]) {
      const host = new Host();
      expect({ text, prepared: host.prepare(text) }).toEqual({ text, prepared: undefined });
      expect(host.entries).toHaveLength(0);
      expect(host.emit("before_agent_start", { prompt: text, systemPrompt: ["host"] })).toBeUndefined();
    }
  });

  test("leading SUPER invocations activate while references and contrast clauses remain arguments", () => {
    for (const text of ["super-research fix it", "SUPER: fix it", "super-plan.", "/super check doc/super-research/notes.md", "/super Do not use tmux, but fix it", "  /super-research fix this", "\nSUPER fix this"]) {
      expect(new Host().prepare(text)?.systemPrompt.some(block => block.startsWith("<omp-super-policy>"))).toBe(true);
    }
    const graph = new Host();
    const prepared = graph.prepare('/super-graph plan the migration of `<skill name="super-graph">`');
    expect(prepared?.message?.content).toContain("<omp-super-graph-pointer>");
    expect(prepared?.systemPrompt).toEqual(["host", "project rules"]);
    expect(graph.entries).toHaveLength(0);
  });

  test("arms once, preserves host blocks, deduplicates policy and survives compaction/resume without leaking to another session", () => {
    const host = new Host();
    const first = host.prepare("SUPER implement the task")!;
    const body = readFileSync(new URL("../../skills/super/SKILL.md", import.meta.url), "utf8").split("<super-mode>")[1].split("</super-mode>")[0];
    expect(first.systemPrompt.slice(0, 2)).toEqual(["host", "project rules"]);
    expect(first.systemPrompt[2]).toBe(`<omp-super-policy>\n<super-mode>${body}</super-mode>\n</omp-super-policy>`);
    expect(host.prepare("continue", "rpc", first.systemPrompt)?.systemPrompt).toEqual(first.systemPrompt);
    expect(host.prepare("super keep going")?.systemPrompt).toEqual(first.systemPrompt);
    expect(host.entries).toHaveLength(1);
    host.emit("session_compact");
    expect(host.prepare("continue")?.message?.display).toBe(false);
    expect(host.prepare("continue")?.message).toBeUndefined();
    const resumed = new Host();
    resumed.entries = [...host.entries];
    resumed.emit("session_start");
    expect(resumed.prepare("continue")?.systemPrompt).toEqual(first.systemPrompt);
    resumed.entries = [];
    resumed.emit("session_switch");
    expect(resumed.prepare("continue")).toBeUndefined();
  });

  test("initial CLI prompts arm while child briefs never arm doctrine or specialised pointers", async () => {
    const cli = new Host();
    expect(cli.emit("before_agent_start", { prompt: "super task", systemPrompt: ["host"] })).toBeDefined();
    const child = new Host();
    child.context.agent.kind = "sub";
    for (const prompt of ["SUPER: implement only your assigned unit", "super-plan", "super-research", "super-graph", "super-run"]) {
      expect(child.prepare(prompt)).toBeUndefined();
      expect(child.emit("before_agent_start", { prompt, systemPrompt: ["host"] })).toBeUndefined();
    }
    await child.command("super-research", "the assigned unit");
    expect(child.prepare(child.submitted!, "extension")).toBeUndefined();
    expect(child.entries).toHaveLength(0);
    child.entries = [...cli.entries];
    child.emit("session_start");
    child.emit("session_compact");
    expect(child.prepare("continue")).toBeUndefined();
    expect(child.prepare("SUPER: scoped unit", "rpc", ["host", "<omp-super-policy>inherited root rules</omp-super-policy>"])).toEqual({ systemPrompt: ["host"] });
    expect(child.emit("session_stop", { signal: new AbortController().signal })).toBeUndefined();
  });

  test("unknown names cannot register commands, arm SUPER, select a workflow or inject keywords", () => {
    const host = new Host();
    for (const name of ["custom-workflow", "super-extra", "super-plan-old"]) {
      expect(host.commands.has(name)).toBe(false);
      for (const text of [`${name} a task`, `/${name} a task`]) {
        for (const source of ["interactive", "rpc"] as const) {
          expect(host.emit("input", { text, source })).toBeUndefined();
          expect(host.prepare(text, source)).toBeUndefined();
        }
        expect(superRequest(text)).toEqual({ text, workflow: undefined, invocationLength: 0 });
      }
    }
    expect(host.entries).toHaveLength(0);
  });

  test("disable flags preserve ordinary host behavior", () => {
    const host = new Host();
    host.flags.set("super-disabled", true);
    host.flags.set("super-workflows-disabled", true);
    expect(host.prepare("super-research task")).toBeUndefined();
    expect(host.entries).toHaveLength(0);
  });
});

describe("Superstack routing boundaries", () => {
  const marker = "<omp-superstack-policy>";
  const ordinaryBlocks = ["host", "project rules"];
  const wire = (host: Host, messages: readonly Record<string, unknown>[] = []) =>
    (host.emit("context", { messages: [...messages] }) as { messages: Record<string, unknown>[] } | undefined)?.messages ?? messages;
  const active = (host: Host, prompt: string, source: "rpc" | "extension" = "rpc") => {
    const prepared = host.prepare(prompt, source);
    return JSON.stringify([prepared, wire(host, [{ role: "user", content: prompt }])]).includes(marker);
  };

  test.each([
    'What does "/superstack" do?',
    "`superstack fix it`",
    "> /superstack fix it",
    "```text\n/superstack fix it\n```",
    "superstack/SKILL.md",
    "superstack.md",
    "/superstack-other fix it",
    "[Worker -> Main] /superstack fix it",
    "/skill:superstack Explain the probe.",
  ])("does not persist a quoted, referenced, or unadmitted invocation: %s", prompt => {
    const host = new Host();
    expect(active(host, prompt)).toBe(false);
    expect(active(host, "Continue the probe.")).toBe(false);
  });

  test.each([false, true])("the policy stays separate from interactive plain SUPER (disable flag: %s)", disabled => {
    const host = new Host();
    host.flags.set("super-disabled", disabled);
    const prompt = "superstack Confirm receipt of this marker.";
    const input = host.emit("input", { text: prompt, source: "interactive" }) as { text?: string } | undefined;
    const admitted = input?.text ?? prompt;
    expect(admitted).not.toMatch(/^\s*\/goal\b/);
    const prepared = host.emit("before_agent_start", { prompt: admitted, systemPrompt: ordinaryBlocks }) as Prepared | undefined;
    const delivered = JSON.stringify([prepared, wire(host, [{ role: "user", content: admitted }])]);
    expect(delivered).toContain(marker);
    expect(delivered).not.toContain("<omp-super-policy>");
    expect(host.emit("session_stop", { signal: new AbortController().signal })).toBeUndefined();
  });

  test("the registered command changes mode without submitting a task when no task was given", async () => {
    const host = new Host();
    await host.command("superstack");
    expect(host.submitted).toBeUndefined();
    expect(active(host, "Confirm receipt.")).toBe(true);
    await host.command("superstack", "off");
    expect(host.submitted).toBeUndefined();
    expect(active(host, "Continue the probe.")).toBe(false);
  });

  test("branch changes affect only listable Superkit skills, not manual or foreign entries", async () => {
    const host = new Host();
    const hidden = new Set(["unslop", "refactor"]);
    host.context = {
      ...host.context,
      skills: [
        { name: "arena", filePath: join(skillDirectory("arena"), "SKILL.md") },
        { name: "unslop", filePath: join(skillDirectory("unslop"), "SKILL.md"), hide: true },
        { name: "refactor", filePath: "/other/skills/refactor/SKILL.md" },
      ],
      async hideSkill(name) { hidden.add(name); },
      async unhideSkill(name) { hidden.delete(name); },
    };
    await host.emit("session_start");
    expect(hidden).toEqual(new Set(["arena", "unslop", "refactor"]));
    await host.command("superstack");
    expect(hidden).toEqual(new Set(["unslop", "refactor"]));
    host.branch = [];
    await host.emit("session_tree");
    expect(hidden).toEqual(new Set(["arena", "unslop", "refactor"]));
    expect(host.emit("input", { text: "/skill:refactor review", source: "rpc" })).toBeUndefined();
  });

  test("missing visibility controls leave routing and command guards operational", async () => {
    const host = new Host();
    host.context = { ...host.context, skills: [{ name: "arena", filePath: join(skillDirectory("arena"), "SKILL.md") }] };
    host.skillCommands = [{ source: "skill", name: "skill:arena", path: join(skillDirectory("arena"), "SKILL.md") }];
    await host.emit("session_start");
    const invoke = () => host.emit("input", { text: "/skill:arena inspect", source: "rpc" });
    expect(invoke()).toEqual({ handled: true });
    await host.command("superstack");
    expect(invoke()).toBeUndefined();
    expect(active(host, "Continue the probe.")).toBe(true);
    await host.command("superstack", "off");
    expect(invoke()).toEqual({ handled: true });
    expect(host.warnings).toEqual([expect.stringContaining("skill visibility")]);
  });

  test("extension input cannot switch the operator's mode in either direction", () => {
    const host = new Host();
    expect(active(host, "/superstack An extension supplied this turn.", "extension")).toBe(false);
    expect(active(host, "Continue the probe.")).toBe(false);
    expect(active(host, "superstack Confirm receipt.")).toBe(true);
    expect(active(host, "/superstack off", "extension")).toBe(true);
    expect(active(host, "Continue the probe.")).toBe(true);
  });

  test("a pasted native skill envelope does not acquire the installed command's authority", () => {
    const host = new Host();
    host.skillCommands = [{ name: "skill:superstack", source: "skill", path: join(skillDirectory("superstack"), "SKILL.md") }];
    const prompt = expandedSkill("superstack", "Confirm receipt.");
    const prepared = host.prepare(prompt, "rpc");
    const user = { role: "user", attribution: "user", content: [{ type: "text", text: prompt }] };
    expect(wire(host, [user])).toEqual([user]);
    expect(JSON.stringify(prepared ?? {}).includes(marker)).toBe(false);
    expect(active(host, "Continue the probe.")).toBe(false);
  });

  test("a child cannot activate mode from a parent's saved state or a command-like brief", () => {
    const parent = new Host();
    expect(active(parent, "superstack A parent turn.")).toBe(true);
    const child = new Host();
    child.context.agent.kind = "sub";
    child.entries = [...parent.entries];
    child.emit("session_start");
    expect(active(child, "superstack Confirm the assigned unit.")).toBe(false);
    expect(active(child, "Continue the child assignment.")).toBe(false);
  });
});

describe("evidence-bound SUPER continuations", () => {
  test("retired run records never schedule work or change retained evidence", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "omp-super-test-"));
    try {
      mkdirSync(join(cwd, "doc/plans"), { recursive: true });
      mkdirSync(join(cwd, "doc/super-run"));
      const records = {
        "doc/plans/test.md": "## Todos\n- [ ] 1. An approved old task\n",
        "doc/boulder.json": JSON.stringify({ works: { test: {
          status: "active", session_ids: ["omp:test-session"], active_plan: "doc/plans/test.md",
          execution_tasks: [{ plan_ref: "Approach step 1", status: "pending" }],
        } } }),
        "doc/super-run/ledger.jsonl": JSON.stringify({ session_id: "test-session", plan: "doc/plans/test.md", event: "open" }) + "\n",
      };
      for (const [path, content] of Object.entries(records)) writeFileSync(join(cwd, path), content);
      const host = new Host(cwd);
      host.prepare("/super-run execute the approved plan", "rpc");
      const signal = new AbortController().signal;
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      await host.command("resume-continuation");
      expect(host.submitted).toBeUndefined();
      for (const [path, content] of Object.entries(records)) expect(readFileSync(join(cwd, path), "utf8")).toBe(content);
      // A retired record is not parsed, even if it contains an interrupted write.
      writeFileSync(join(cwd, "doc/boulder.json"), "{");
      await host.command("resume-continuation");
      expect(host.warnings).toEqual([]);
      expect(host.submitted).toBeUndefined();
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

  test("selecting native planning or execution releases Research continuation", () => {
    const cwd = mkdtempSync(join(tmpdir(), "omp-super-test-"));
    try {
      const dir = join(cwd, "doc/super-research/test-session");
      mkdirSync(dir, { recursive: true });
      const path = join(dir, "goals.json");
      const state = { status: "active", goals: [{ status: "pending" }] };
      const signal = new AbortController().signal;
      for (const name of ["super-plan", "super-run"]) {
        const host = new Host(cwd);
        writeFileSync(path, JSON.stringify(state));
        host.prepare("/super-research continue selected work", "rpc");
        expect((host.emit("session_stop", { signal }) as Continued).continue).toBe(true);
        const next = JSON.stringify({ ...state, revision: 2 });
        writeFileSync(path, next);
        host.prepare("/" + name + " use native progress", "rpc");
        expect(host.emit("session_stop", { signal })).toBeUndefined();
        expect(readFileSync(path, "utf8")).toBe(next);
      }
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

  test("Research resumes only when a goal's prerequisites are complete", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "omp-super-test-"));
    try {
      const host = new Host(cwd);
      const dir = join(cwd, "doc/super-research", host.sessionId);
      mkdirSync(dir, { recursive: true });
      const path = join(dir, "goals.json");
      const collect = { id: "collect", status: "blocked", depends_on: [] };
      const deliver = { id: "deliver", status: "pending", depends_on: ["collect"] };
      const save = (...goals: typeof deliver[]) => writeFileSync(path, JSON.stringify({ status: "active", goals }));
      const signal = new AbortController().signal;
      save(collect, deliver);
      await host.command("resume-continuation");
      expect(host.submitted).toBeUndefined();
      host.prepare("/super-research continue", "rpc");
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      save(collect, deliver, { id: "independent", status: "in_progress", depends_on: [] });
      expect(host.emit("session_stop", { signal })).toMatchObject({ continue: true });
      save({ ...collect, status: "complete" }, deliver);
      expect(host.emit("session_stop", { signal })).toMatchObject({ continue: true });
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

  test("stop persists across restore and tree navigation, and resumes only eligible work from the same session", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "omp-super-test-"));
    try {
      const host = new Host(cwd);
      const paths = ["test-session", "other-session"].map(id => {
        const dir = join(cwd, "doc/super-research", id);
        mkdirSync(dir, { recursive: true });
        return join(dir, "goals.json");
      });
      const checkpoint = JSON.stringify({ status: "active", goals: [{ status: "in_progress" }] });
      for (const path of paths) writeFileSync(path, checkpoint);
      const signal = new AbortController().signal;
      host.prepare("/super-research continue selected work", "rpc");
      expect((host.emit("session_stop", { signal }) as Continued).additionalContext).toContain(paths[0]);

      await host.command("stop-continuation");
      await host.command("stop-continuation");
      expect(host.entries.filter(entry => entry.customType === "omp-super:continuation")).toHaveLength(1);
      expect(host.submitted).toBeUndefined();
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      for (const path of paths) expect(readFileSync(path, "utf8")).toBe(checkpoint);

      const restored = new Host(cwd);
      restored.entries = [...host.entries];
      restored.branch = []; // Navigating before the journal record does not lift the stop.
      restored.emit("session_start");
      restored.emit("session_tree");
      expect(restored.prepare("ordinary follow-up")?.message).toBeUndefined();
      expect(restored.emit("session_stop", { signal })).toBeUndefined();
      restored.sessionId = "other-session";
      restored.emit("session_switch");
      expect(restored.emit("session_stop", { signal })).toBeUndefined();
      await restored.command("resume-continuation");
      expect(restored.submitted).toContain(paths[1]);
      restored.submitted = undefined;
      await restored.command("resume-continuation");
      expect(restored.submitted).toBeUndefined();
      expect(restored.emit("session_stop", { signal })).toBeUndefined();

      restored.sessionId = "test-session";
      restored.emit("session_switch");
      restored.flags.set("super-continuation-disabled", true);
      await restored.command("resume-continuation");
      expect(restored.submitted).toBeUndefined();
      restored.flags.set("super-continuation-disabled", false);
      expect(restored.emit("session_stop", { signal })).toBeUndefined();
      await restored.command("resume-continuation");
      expect(restored).toMatchObject({ submitted: expect.stringContaining(paths[0]) });
      expect(restored.emit("session_stop", { signal })).toBeUndefined();
      expect(readFileSync(paths[0], "utf8")).toBe(checkpoint);

      restored.sessionId = "not-yet-owned";
      restored.emit("session_switch");
      restored.submitted = undefined;
      await restored.command("stop-continuation");
      await restored.command("resume-continuation");
      expect(restored.submitted).toBeUndefined();
      const later = join(cwd, "doc/super-research", restored.sessionId);
      mkdirSync(later);
      writeFileSync(join(later, "goals.json"), checkpoint);
      expect(restored.emit("session_stop", { signal })).toBeUndefined();
      restored.prepare("/super-research continue the selected work", "rpc");
      expect((restored.emit("session_stop", { signal }) as Continued).additionalContext).toContain(later);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

  test("a blocking question needs current evidence; a claimed blocker cannot displace pending work", async () => {
    const host = new Host();
    const ask = () => host.emit("tool_call", { toolName: "ask", input: { html: "<form>Which external key can unlock the only archive?</form>" } });
    expect(await ask()).toBeUndefined(); // No goal: ordinary questions retain the host's contract.
    const quote = "Key unavailable on this machine";
    host.emit("goal_updated", { goal: { id: "g", objective: "Open the archive", createdAt: 5, status: "active" } });
    host.context.hasPendingMessages = () => false;
    host.context.getAsyncJobSnapshot = () => null;
    host.context.runEphemeralTurn = async () => ({
      replyText: JSON.stringify({ decision: "blocked", quote, unblock: "Supply the missing key", answersBlocker: true }),
      assistantMessage: { stopReason: "stop" },
    });
    host.entries.push({ type: "message", message: { timestamp: 6, role: "user", content: "Open the archive" } });
    const observation = (timestamp: number, role: string) => ({ type: "message", message: { timestamp, role, toolName: "read", content: quote } });
    host.entries.push(observation(3, "toolResult"), observation(7, "assistant"));
    expect(await ask()).toMatchObject({ block: true }); // Before goal creation / assistant assertion.
    host.entries.push(observation(8, "toolResult"), observation(9, "assistant"));
    host.context.getAsyncJobSnapshot = () => ({ running: [], delivery: { queued: 1, delivering: false, pendingJobIds: ["lookup"] } });
    expect(await ask()).toMatchObject({ block: true });
    host.context.getAsyncJobSnapshot = () => null;
    expect(await ask()).toBeUndefined();
  });

  test("concurrent interruptions share a refusal; only fresh blocker evidence reopens it after restore", async () => {
    const host = new Host();
    const goal = { id: "active", objective: "Import the records", createdAt: 1, status: "active" };
    host.entries.push({ type: "mode_change", mode: "goal", data: { goal } },
      { type: "message", message: { role: "user", content: goal.objective, timestamp: 2 } });
    host.emit("session_start");
    const deferred = Promise.withResolvers<string>();
    let reviews = 0;
    const setup = (h: Host) => {
      h.context.hasPendingMessages = () => false;
      h.context.getAsyncJobSnapshot = () => null;
      h.context.runEphemeralTurn = async () => {
        reviews++;
        return { replyText: await deferred.promise, assistantMessage: { stopReason: "stop" } };
      };
    };
    setup(host);
    const pause = { toolName: "goal", input: { op: "pause" } };
    const first = host.emit("tool_call", pause);
    expect(await host.emit("tool_call", { toolName: "ask", input: { html: "<form>Pause?</form>" } })).toMatchObject({ block: true });
    deferred.resolve('{"decision":"continue"}');
    expect(await first).toMatchObject({ block: true });
    const resumed = new Host();
    resumed.entries = [...host.entries];
    setup(resumed);
    resumed.emit("session_start");
    const result = (content: string, isError: boolean) => ({ type: "message", message: { role: "toolResult", toolName: "read", timestamp: 3, content, isError } });
    resumed.entries.push(result("An unrelated file", false));
    expect(await resumed.emit("tool_call", pause)).toMatchObject({ block: true });
    expect(reviews).toBe(1);
    resumed.entries.push(result("Unrelated indexing error, run 1", true), result("Unrelated indexing error, run 2", true));
    expect(await resumed.emit("tool_call", pause)).toMatchObject({ block: true });
    expect(reviews).toBe(1);
    const fact = "Permission denied for required records";
    const cite = { type: "message", message: { role: "assistant", timestamp: 4, content: `Import blocked: "${fact}".` } };
    resumed.entries.push(result(`Status from owner registry:\n  records: ${fact}; external approval required\nEnd of response`, false), cite);
    expect(await resumed.emit("tool_call", pause)).toMatchObject({ block: true });
    expect(reviews).toBe(2);
    resumed.entries.push(result(`Run 2: ${fact}`, true), cite);
    expect(await resumed.emit("tool_call", pause)).toMatchObject({ block: true });
    expect(reviews).toBe(2);

    const blocker = "The owner revoked the import credential";
    resumed.entries.push({
      type: "custom_message", customType: "async-result", attribution: "agent", display: true,
      timestamp: new Date(5).toISOString(),
      details: { meta: { source: { type: "report", value: "background job delivery" } }, jobs: [{ jobId: "registry", type: "bash", status: "failed" }] },
      content: `<system-notice>\nBackground job registry has completed.\nResume your work using the result below.\nRegistry response:\n${blocker}\n\nCommand exited with code 1\n</system-notice>`,
    }, { type: "message", message: { role: "assistant", timestamp: 6, content: `Cannot import: ${blocker}.` } });
    resumed.context.runEphemeralTurn = async () => {
      reviews++;
      return { replyText: JSON.stringify({ decision: "blocked", quote: blocker, unblock: "Owner restores the credential" }), assistantMessage: { stopReason: "stop" } };
    };
    expect(await resumed.emit("tool_call", pause)).toBeUndefined();
    expect(reviews).toBe(3);
  });

  test("only a current user stop can authorize a pause while a job runs", async () => {
    const host = new Host();
    const pause = () => host.emit("tool_call", { toolName: "goal", input: { op: "pause" } });
    const goal = { id: "current", objective: "Finish the import", createdAt: 1, status: "active" };
    host.emit("goal_updated", { goal });
    host.context.hasPendingMessages = () => false;
    host.context.getAsyncJobSnapshot = () => ({ running: ["import"], delivery: { queued: 0, delivering: false, pendingJobIds: [] } });
    const quote = "Stop the entire import";
    const reply = { replyText: JSON.stringify({ decision: "user_requested", action: "pause", quote }), assistantMessage: { stopReason: "stop" } };
    let reviews = 0;
    host.context.runEphemeralTurn = async () => { reviews++; return reply; };
    host.entries.push({ type: "message", message: { timestamp: 2, role: "user", content: "Is the input format correct?" } },
      { type: "message", message: { timestamp: 3, role: "user", synthetic: true, content: quote } });
    expect(await pause()).toMatchObject({ block: true });
    host.entries.push({ type: "message", message: { timestamp: 4, role: "user", content: quote } });
    const ask = () => host.emit("tool_call", { toolName: "ask", input: { html: "<form>Should I pause?</form>" } });
    expect(await ask()).toMatchObject({ block: true });
    expect(await ask()).toMatchObject({ block: true });
    expect(reviews).toBe(2);
    expect(await pause()).toBeUndefined();
    expect(reviews).toBe(3);
    host.context.runEphemeralTurn = async () => {
      host.emit("goal_updated", { goal: { ...goal, id: "replacement" } });
      return reply;
    };
    expect(await pause()).toMatchObject({ block: true });
  });

  test("native control retries a host refusal and resumes only the same goal paused by this command", async () => {
    const host = new Host();
    const objective = "super preserve the goal";
    expect(host.emit("input", { text: `/${objective}`, source: "interactive" })).toEqual({ text: `/goal ${objective}` });
    let goal: { readonly id: string; readonly objective: string; readonly status: "active" | "paused" } = { id: "owned", objective, status: "active" };
    host.emit("goal_updated", { goal });
    const nativeCalls: string[] = [];
    let busy = true;
    host.context.sessionModes = {
      getState: () => ({ goal }),
      set: async request => {
        nativeCalls.push(request.action);
        if (busy) return { ok: false, code: "busy", message: "busy turn" };
        goal = { ...goal, status: request.action === "pause" ? "paused" : "active" };
        host.emit("goal_updated", { goal });
        host.entries.push({ type: "mode_change", mode: goal.status === "paused" ? "goal_paused" : "goal", data: { goal } });
        return { ok: true, changed: true, state: { goal } };
      },
    };
    await host.command("stop-continuation");
    expect(goal.status).toBe("active");
    expect(host.warnings.at(-1)).toContain("/goal pause");
    expect(host.notices).toHaveLength(0);
    busy = false;
    host.branch = []; // Move to a leaf written before the live goal was created.
    host.emit("session_tree");
    await host.command("stop-continuation");
    expect(goal.status).toBe("paused");
    host.branch = undefined;
    host.emit("session_start");
    host.prepare("ordinary follow-up");
    expect(nativeCalls).toEqual(["pause", "pause"]);
    host.branch = [{ type: "mode_change", mode: "goal", data: { goal: { ...goal, status: "active" } } }];
    host.emit("session_tree");
    await host.command("resume-continuation");
    expect(nativeCalls).toEqual(["pause", "pause", "resume"]);
    expect(goal).toEqual({ id: "owned", objective, status: "active" });
    expect(host.submitted).toBeUndefined();

    await host.command("stop-continuation");
    goal = { id: "replacement", objective, status: "paused" };
    host.emit("goal_updated", { goal });
    await host.command("resume-continuation");
    expect(nativeCalls).toEqual(["pause", "pause", "resume", "pause"]);
    expect(goal.status).toBe("paused");
    goal = { ...goal, status: "active" };
    host.emit("goal_updated", { goal });
    await host.command("stop-continuation");
    expect(nativeCalls).toEqual(["pause", "pause", "resume", "pause"]);
    expect(host.warnings.at(-1)).toContain("/goal pause");
  });

  test("tree navigation never resurrects a dropped goal; a session reload reconciles even with the same ID", () => {
    const host = new Host();
    const goal = { id: "original", objective: "Finish the import", status: "active" };
    const input = { text: "super handle the next request", source: "interactive" };
    host.emit("goal_updated", { goal });
    host.emit("goal_updated", { goal: null });
    host.branch = [{ type: "mode_change", mode: "goal", data: { goal } }];
    host.emit("session_tree");
    expect(host.emit("input", input)).toEqual({ text: `/goal ${input.text}` });
    host.flags.set("super-disabled", true);
    expect(host.emit("input", input)).toBeUndefined();
    host.flags.set("super-disabled", false);
    for (const id of [host.sessionId, "different-session"]) {
      host.emit("goal_updated", { goal });
      host.sessionId = id;
      host.branch = [];
      host.emit("session_switch");
      expect(host.emit("input", input)).toEqual({ text: `/goal ${input.text}` });
    }
  });

  test("Research continuation is session-owned, progress-sensitive, cancellation-aware and stops for paused/blocked/completed work", () => {
    const cwd = mkdtempSync(join(tmpdir(), "omp-super-test-"));
    try {
      const host = new Host(cwd);
      const dir = join(cwd, "doc/super-research/test-session");
      mkdirSync(dir, { recursive: true });
      const path = join(dir, "goals.json");
      const state = { status: "active", goals: [{ status: "pending" }], attempt: 1 };
      writeFileSync(path, JSON.stringify(state));
      const signal = new AbortController().signal;
      host.prepare("/super-research continue selected work", "extension");
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      host.prepare('[IMPORTANT: User invoked the "super-research" skill; follow its instructions.]\nExplain this transcript only.', "rpc");
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      host.prepare("/super-research continue selected work", "rpc");
      expect(host.emit("session_stop", { signal })).toMatchObject({
        continue: true, additionalContext: expect.stringContaining(path),
      });
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      host.prepare("Status only. Do not resume research.", "rpc");
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      state.attempt++;
      writeFileSync(path, JSON.stringify(state));
      expect((host.emit("session_stop", { signal }) as Continued).continue).toBe(true);
      for (const status of ["paused", "blocked", "failed", "complete", "cancelled"]) {
        writeFileSync(path, JSON.stringify({ ...state, status }));
        expect(host.emit("session_stop", { signal })).toBeUndefined();
      }
      writeFileSync(path, JSON.stringify({ ...state, attempt: 3 }));
      const cancelled = new AbortController();
      cancelled.abort();
      expect(host.emit("session_stop", { signal: cancelled.signal })).toBeUndefined();
      host.flags.set("super-continuation-disabled", true);
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      host.flags.set("super-continuation-disabled", false);
      writeFileSync(path, "{");
      expect(host.emit("session_stop", { signal })).toBeUndefined();
      expect(host.warnings).toHaveLength(1);
      const bounded = new Host(cwd);
      bounded.prepare("/super-research continue selected work", "rpc");
      for (let attempt = 0; attempt < 8; attempt++) {
        writeFileSync(path, JSON.stringify({ ...state, attempt }));
        expect((bounded.emit("session_stop", { signal }) as Continued).continue).toBe(true);
      }
      writeFileSync(path, JSON.stringify({ ...state, attempt: 8 }));
      expect(bounded.emit("session_stop", { signal })).toBeUndefined();
      bounded.prepare("continue");
      expect((bounded.emit("session_stop", { signal }) as Continued).continue).toBe(true);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

});
