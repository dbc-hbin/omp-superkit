import { dirname } from "node:path";
import { insertWorkflowGuidance } from "./decision-skills";
import { messageText, nativeSkillDetails, nativeSkillHeader, sameSkillPath } from "./native-skill";
import type { SuperApi, SuperContext } from "./super";
import { createStackPrompt, deliveredInputs, isUser, stackPrefix, type StackSkill } from "./superstack-prompt";
import { registerSuperstackSkillGate } from "./superstack-skills";

const name = "superstack";
const stateType = "omp-superstack:state";
const blockedType = "omp-superstack:blocked-skill";
const disabledFlag = "super-workflows-disabled";
const nativePrefix = /^\s*\/skill:superstack(?=\s|$)\s*/;
const nativeHeader = nativeSkillHeader(name);
type Message = Record<string, unknown>;
type Preparation = {
  readonly prompt: string;
  readonly source?: "interactive" | "rpc" | "extension";
  readonly specialist: boolean;
};
type NativeTurn = { readonly text: string; readonly timestamp: unknown; readonly args: string; readonly initial: boolean };

export function superstackPrefix(text: string): string | undefined {
  return stackPrefix.exec(text)?.[0];
}

function savedChoice(ctx: SuperContext): boolean | undefined {
  const state = ctx.sessionManager.getBranch().findLast(entry =>
    entry.type === "custom" && entry.customType === stateType && typeof entry.data === "boolean")?.data;
  return typeof state === "boolean" ? state : undefined;
}

export function createSuperstack(pi: SuperApi, skill: StackSkill, { keyword, defaultEnabled }: {
  readonly keyword?: (user: Message, latest: Message | undefined, ctx: SuperContext) => boolean;
  readonly defaultEnabled?: (ctx: SuperContext) => boolean;
} = {}) {
  const prompt = createStackPrompt(skill);
  const disabled = () => Boolean(pi.getFlag(disabledFlag));
  const admitted = () => pi.getCommands().some(command =>
    command.source === "skill" && command.name === `skill:${name}` && sameSkillPath(command.path, skill.path));
  let sessionId: string | undefined;
  let branchChoice: boolean | undefined;
  let userDefault = false;
  const enabled = () => branchChoice ?? userDefault;
  let pending: Preparation | undefined;
  let specialist = false;
  let nativeTurn: NativeTurn | undefined;
  let controlTurn = false;
  let initialCli = true;
  let keywordTurn: { timestamp: unknown } | undefined;
  const active = (ctx: SuperContext) => !disabled() &&
    ctx.sessionManager.getSessionId() === sessionId && (enabled() || keywordTurn !== undefined);
  const skills = registerSuperstackSkillGate(pi, dirname(dirname(skill.path)), active);
  const blocked = new Set<string>();

  // ACP and positional CLI skills can arrive already expanded, without input.
  // Only a newly delivered, user-attributed skill can cancel the current turn.
  // OMP journals even interrupted messages, so exclude this delivery on replay.
  pi.on("message_start", ({ message }, ctx) => {
    if (active(ctx)) return;
    const details = nativeSkillDetails(message);
    if (!details || !skills.ownsPrompt(details.path)) return;
    const key = `${message.timestamp}:${details.path}`;
    blocked.add(key);
    ctx.abort();
    pi.appendEntry(blockedType, key);
    skills.block(ctx);
  });

  const clearKeyword = (ctx: SuperContext) => {
    if (keywordTurn) {
      keywordTurn = undefined;
      skills.sync(ctx);
    }
  };
  // Aborted turns skip session_stop. Clear the temporary grant on either
  // terminal event, before the next request.
  pi.on("agent_end", async (_event, ctx) => {
    clearKeyword(ctx);
    await skills.refresh(ctx);
  });
  pi.on("session_stop", (_event, ctx) => {
    clearKeyword(ctx);
    return undefined;
  });

  const restore = (ctx: SuperContext) => {
    sessionId = ctx.sessionManager.getSessionId();
    blocked.clear();
    for (const entry of ctx.sessionManager.getBranch()) {
      if (entry.type === "custom" && entry.customType === blockedType && typeof entry.data === "string") blocked.add(entry.data);
    }
    branchChoice = ctx.agent.kind === "main" ? savedChoice(ctx) : skills.inherited(ctx);
    userDefault = branchChoice === undefined && (defaultEnabled?.(ctx) ?? false);
    pending = undefined;
    specialist = false;
    nativeTurn = undefined;
    controlTurn = false;
    initialCli = true;
    keywordTurn = undefined;
    skills.sync(ctx);
  };
  const sync = (ctx: SuperContext) => {
    if (sessionId !== ctx.sessionManager.getSessionId()) restore(ctx);
  };
  const setEnabled = (next: boolean, ctx: SuperContext) => {
    if (next === branchChoice) return false;
    pi.appendEntry(stateType, next);
    const changed = next !== enabled();
    branchChoice = next;
    if (changed) skills.sync(ctx);
    return true;
  };
  const control = async (args: string, ctx: SuperContext) => {
    const next = args !== "off";
    if (next && disabled()) {
      ctx.ui.notify(`Superstack routing is disabled by --${disabledFlag}.`, "info");
    } else {
      if (!next) {
        nativeTurn = undefined;
        controlTurn = false;
        clearKeyword(ctx);
      }
      if (setEnabled(next, ctx)) await ctx.sessionManager.ensureOnDisk?.();
      await skills.refresh(ctx);
      ctx.ui.notify(next ? "Superstack enabled for this branch." : "Superstack disabled for this branch.", "info");
    }
    return { handled: true };
  };

  pi.registerCommand(name, {
    description: "Enable branch-local skill routing for an optional task, or use off to disable it",
    handler: async (raw, ctx) => {
      if (ctx.agent.kind !== "main") return;
      sync(ctx);
      const args = raw.trim();
      if (!args || args === "off") {
        await control(args, ctx);
      } else {
        if (!disabled() && setEnabled(true, ctx)) await skills.refresh(ctx);
        await pi.sendUserMessage(`superstack ${args}`);
      }
    },
  });

  return {
    restore,
    active,
    skills,
    input(text: string, ctx: SuperContext) {
      sync(ctx);
      const blocked = skills.input(text, ctx);
      if (blocked) return blocked;
      if (ctx.agent.kind !== "main") return;
      const prefix = superstackPrefix(text);
      const native = nativePrefix.exec(text)?.[0];
      if (!prefix && !native) return;
      if (native) {
        const args = text.slice(native.length).trim();
        // Keep host native dispatch (including its exact body) when routing is disabled.
        if (!disabled() && admitted() && (!args || args === "off")) return control(args, ctx);
        return;
      }
      const args = text.slice(prefix?.length ?? 0).trim();
      if (!args || args === "off") return control(args, ctx);
      if (!disabled()) setEnabled(true, ctx);
      // Keep the original arguments, attribution, and attachments in the host's ordinary input path.
      return { text: text.replace(/^(\s*)\//, "$1") };
    },
    prepare(next: Preparation, ctx: SuperContext) {
      if (ctx.agent.kind !== "main") return;
      sync(ctx);
      // The host can repeat preparation when its base policy changes. Keep the input provenance.
      if (pending?.prompt === next.prompt && next.source === undefined) return;
      pending = next.prompt.includes(nativeHeader) ||
        (initialCli && next.source === undefined && (nativePrefix.test(next.prompt) || stackPrefix.test(next.prompt))) ? next : undefined;
      specialist = next.specialist;
      nativeTurn = undefined;
      controlTurn = false;
    },
    project(messages: Message[], ctx: SuperContext): Message[] | undefined {
      sync(ctx);
      let filtered: Message[] | undefined;
      if (blocked.size) {
        filtered = messages.filter(message => {
          const details = nativeSkillDetails(message);
          return !details || !blocked.has(`${message.timestamp}:${details.path}`);
        });
        if (filtered.length === messages.length) filtered = undefined;
        else messages = filtered;
      }
      // A worker receives the policy, not the ability to toggle it from its brief.
      if (ctx.agent.kind === "sub") {
        if (!active(ctx) || !messages.length) return filtered;
        const projected = [...messages];
        insertWorkflowGuidance(projected, ctx, prompt.instruction(ctx, specialist, false));
        return projected;
      }
      const routingDisabled = disabled();
      const latest = messages.findLastIndex(isUser);
      const user = messages[latest];
      const current = pending;
      // before_agent_start sees text only. Match that preparation to the
      // delivered user messages, not a formatted envelope found in history.
      const text = user && (current || nativeTurn) ? messageText(user) : "";
      if (current && user) {
        const delivered = deliveredInputs(messages, latest, current.prompt);
        if (delivered) pending = undefined;
        if (delivered && current.source !== "extension") {
          for (const delivery of delivered) {
            const expanded = prompt.nativeMessage(delivery.message, delivery.text);
            if (!expanded?.explicit || !admitted()) continue;
            if (!routingDisabled) setEnabled(expanded.args.trim() !== "off", ctx);
            if (delivery.message === user) {
              nativeTurn = { text, timestamp: user.timestamp, args: expanded.args, initial: false };
            }
          }
          if (!nativeTurn && delivered.length === 1 && initialCli &&
            current.source === undefined && user.role === "user" && user.attribution === "user" &&
            (ctx.mode === "print" || ctx.mode === "json" || ctx.mode === "tui") &&
            process.argv.slice(2).some(argument => argument.trim() === text.trim())) {
            // These frontends can pass positional text straight to the session.
            // sendUserMessage also bypasses input, so attribution alone isn't proof.
            initialCli = false;
            const rawNative = nativePrefix.exec(text)?.[0];
            const prefix = superstackPrefix(text);
            if (rawNative && admitted()) {
              const args = text.slice(rawNative.length).trim();
              if (!routingDisabled) setEnabled(args !== "off", ctx);
              nativeTurn = { text, timestamp: user.timestamp, args, initial: true };
            } else if (prefix) {
              const args = text.slice(prefix.length).trim();
              controlTurn = !args || args === "off";
              if (args === "off" || !routingDisabled) setEnabled(args !== "off", ctx);
            }
          }
        }
      }

      // A shorter projection can predate the live turn. A new summary without
      // the native prompt, however, needs the policy again after compaction.
      // The summary itself can be newer than every row retained behind it.
      const anchor = (user ?? messages.at(-1))?.timestamp;
      const beforeTurn = (turn: { timestamp: unknown }) =>
        typeof anchor === "number" && typeof turn.timestamp === "number" && anchor < turn.timestamp;
      const native = nativeTurn?.text === text && nativeTurn.timestamp === user?.timestamp ? nativeTurn : undefined;
      const nativePolicy = native ?? (nativeTurn && beforeTurn(nativeTurn) ? nativeTurn : undefined);
      const nativeOff = nativePolicy?.args.trim() === "off" && !routingDisabled;
      if (!keywordTurn || (user && !beforeTurn(keywordTurn))) {
        if (!routingDisabled && !specialist && !nativePolicy && user && keyword?.(user, messages.at(-1), ctx)) {
          const granted = keywordTurn !== undefined;
          keywordTurn = { timestamp: user.timestamp };
          if (!granted) skills.sync(ctx);
        } else {
          clearKeyword(ctx);
        }
      }
      const route = !nativePolicy && active(ctx) && (!specialist || skill.admitted(ctx));
      const ownControl = controlTurn || nativeOff;
      const invocation = native && !nativeOff ? { index: latest, initial: native.initial, args: native.args } : undefined;
      const projected = prompt.project(messages, invocation, active(ctx) ? undefined : skills.ownsPrompt);
      if (messages.length && (route || (ownControl && user))) {
        const output = projected ?? [...messages];
        insertWorkflowGuidance(output, ctx, prompt.instruction(ctx, specialist, ownControl));
        return output;
      }
      return projected ?? filtered;
    },
  };
}
