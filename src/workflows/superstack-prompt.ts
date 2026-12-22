import { dirname, join } from "node:path";
import { messageText, nativeSkillDetails, nativeSkillInvocation, nativeSkillPrompt, projectText, sameSkillPath } from "./native-skill";
import type { SuperContext } from "./super";

export const stackPrefix = /^\s*\/?superstack(?=\s|$)\s*/i;
const nativeToken = /(?:^|\s)\/skill:superstack(?=\s|$)/;
const gatedPointer = /^<omp-(refactor|unslop)-pointer>The user explicitly invoked \1\.[\s\S]*?<\/omp-\1-pointer>/gm;
const specialistRoles = new Set(["scout", "sonic", "reviewer", "security-reviewer", "moonshot-task"]);

type Message = Record<string, unknown>;
export type StackSkill = {
  readonly path: string;
  readonly body: () => string;
  readonly visible: (text: string) => string;
  readonly admitted: (ctx: SuperContext) => boolean;
};

export const isUser = (message: Message) => message.role === "user"
  ? message.attribution !== "agent" && message.synthetic !== true
  : message.role === "custom" && message.customType === "skill-prompt" && message.attribution === "user";

// OMP may prepare several queued user messages together. Only accept an exact match.
export function deliveredInputs(messages: readonly Message[], latest: number, prompt: string) {
  const delivered: { readonly message: Message; readonly text: string }[] = [];
  let remaining = prompt;
  for (let index = latest; index >= 0; index--) {
    const message = messages[index];
    if (!isUser(message)) continue;
    const text = messageText(message);
    delivered.push({ message, text });
    if (remaining === text) return delivered.reverse();
    if (!remaining.endsWith(`\n\n${text}`)) return;
    remaining = remaining.slice(0, -(text.length + 2));
  }
}

export function createStackPrompt(skill: StackSkill) {
  const directory = dirname(skill.path);

  function nativeMessage(message: Message, text: string) {
    const details = nativeSkillDetails(message);
    if (details?.name !== "superstack" || !sameSkillPath(details.path, skill.path)) return;
    const envelope = nativeSkillInvocation(text);
    if (envelope?.name !== "superstack" || !sameSkillPath(join(envelope.directory, "SKILL.md"), details.path)) return;
    return { args: envelope.args, explicit: details.prompt === undefined || nativeToken.test(skill.visible(details.prompt)) };
  }

  function instruction(ctx: SuperContext, specialist: boolean, modeControl: boolean) {
    if (modeControl) return "This request changes only the Superstack setting. Acknowledge it without beginning, inventing, or resuming work.";
    // An explicit specialist keeps its workflow. Only ordinary routing needs the skill index.
    const heading = specialist ? "### Decision principles" : "## Route the request";
    const section = new RegExp(`^${heading}\\r?\\n([\\s\\S]+?)(?=^## )`, "m").exec(skill.body())?.[1].trim();
    if (!section) throw new Error(`${skill.path}: missing ${heading}`);
    if (specialist) {
      const catalog = join(directory, "references/pstack-catalog.md");
      return `Keep the selected workflow and output format. Resolve paths from ${JSON.stringify(directory)}. Optional index: ${JSON.stringify(catalog)}\n\n${section}`;
    }
    const admitted = skill.admitted(ctx);
    const source = admitted ? `Packaged Superstack directory: ${JSON.stringify(directory)}`
      : "The packaged Superstack skill is not admitted by native OMP; its bundled procedures are unavailable this turn.";
    // OMP's definition name identifies the role; the job id and brief are caller-controlled.
    const assigned = ctx.agent.kind === "sub" && specialistRoles.has(ctx.agent.name ?? "");
    const policy = admitted && !assigned ? section : section.replace(
      /^### Skills by outcome[\s\S]*?(?=^### Decision principles)/m,
      admitted ? "Follow the assigned role and output contract. Read assigned procedures once; do not re-route the parent task.\n\n" : "",
    );
    return `<omp-superstack-policy>\n${source}\n\n${policy}\n</omp-superstack-policy>`;
  }

  function project(messages: Message[], current: { readonly index: number; readonly initial: boolean; readonly args: string } | undefined,
    closed: ((path: string) => boolean) | undefined) {
    let projected: Message[] | undefined;
    for (const [index, message] of messages.entries()) {
      let replacement: string | undefined;
      if (index === current?.index) {
        if (current.initial) replacement = nativeSkillPrompt("superstack", skill.body(), directory, current.args);
      } else if (!closed && message.role === "user" && isUser(message) && message.parentIrc === undefined) {
        // Strip only at model delivery: command-looking arguments must never be dispatched again.
        const text = messageText(message);
        const prefix = stackPrefix.exec(text);
        if (prefix) {
          const args = text.slice(prefix[0].length);
          if (args && args.trim() !== "off") replacement = args;
        }
      } else if (message.role === "custom") {
        const details = nativeSkillDetails(message);
        if (details && closed?.(details.path)) {
          replacement = nativeSkillInvocation(messageText(message))?.args ?? "";
        } else if (details?.name === "superstack") {
          const invocation = nativeMessage(message, messageText(message));
          if (invocation) replacement = invocation.args.trim() === "off" ? "" : invocation.args;
        } else if (closed && message.display === false) {
          const text = messageText(message);
          if (text.search(gatedPointer) !== -1) replacement = text.replace(gatedPointer, "").trim();
        }
      }
      if (replacement === undefined) projected?.push(message);
      else {
        projected ??= messages.slice(0, index);
        projected.push(...projectText(message, replacement));
      }
    }
    return projected;
  }

  return { nativeMessage, instruction, project };
}
