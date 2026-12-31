import { parseInvocation, visibleSuperText } from "./super";
import type { SuperApi, SuperContext } from "./super";
import { quoteChillax } from "./native-keywords";
import { messageText } from "./native-skill";
import { superstackPrefix } from "./superstack";

const word = "superstack";
type Message = Readonly<Record<string, unknown>>;

function keywordText(visible: string): string {
  // Preserve UTF-16 offsets so the same exclusions apply to matching and highlighting.
  return visible.replace(/(?<!\w)'[^'\r\n]+'(?!\w)/g, quote => " ".repeat(quote.length));
}

// The interactive SUPER handler forwards its objective through OMP's native /goal route.
function objective(text: string): string {
  return text.trim().replace(/^\/goal\s+/i, "").replace(/^\/(?=super(?:\s|$))/i, "");
}

export function registerSuperstackKeyword(pi: SuperApi) {
  let matches: ((text: string) => boolean) | undefined;
  let identity = (text: string) => text;
  let removeDecoration: (() => void) | undefined;
  let active: { readonly text: string; readonly timestamp: unknown } | undefined;
  let initial = true;
  const submitted = new Set<string>();
  const record = (text: string) => {
    const input = objective(text);
    if (!superstackPrefix(text) && matches?.(input)) submitted.add(identity(input));
  };
  const activeGoal = (ctx: SuperContext) => {
    const goal = ctx.sessionModes?.getState().goal;
    return goal?.status === "active" ? goal.objective : undefined;
  };

  pi.on("session_start", async (_event, ctx) => {
    removeDecoration?.();
    removeDecoration = undefined;
    matches = undefined;
    identity = text => text;
    if (ctx.agent.kind !== "main") return;
    const [{ containsMagicKeyword, magicKeywordRanges }, { lookup }, { findScopedSettings }] = await Promise.all([
      import("@oh-my-pi/pi-coding-agent/session/magic-keywords"),
      import("@oh-my-pi/pi-coding-agent/config/registry"),
      import("@oh-my-pi/pi-coding-agent/config/settings"),
    ]);
    const scope = findScopedSettings(ctx.cwd);
    const enabled = lookup("magicKeywords.enabled");
    if (scope && enabled) {
      const keywordEnabled = () => enabled.get(scope) === true && !pi.getFlag("super-workflows-disabled");
      matches = text => keywordEnabled() && containsMagicKeyword(keywordText(visibleSuperText(text)), word);
      // SUPER can quote a competing keyword between input capture and delivery.
      identity = text => quoteChillax(text, magicKeywordRanges);
      // Paint the same-width word over the host's typo underline without changing the draft.
      removeDecoration = ctx.ui.composer?.addDecorator(text => {
        if (!keywordEnabled()) return [];
        const visible = visibleSuperText(text);
        const ranges = magicKeywordRanges(keywordText(visible), [word]);
        if (!ranges.length) return [];
        const { workflow } = parseInvocation(text, visible);
        if (workflow !== undefined && workflow !== word) return [];
        // OMP leaves the decorator installed when it suspends the extension.
        if (!pi.getCommands().some(command => command.source === "extension" && command.name === word)) return [];
        return ranges.map(({ from, to }) => ({ from, to, s: "accent", label: word }));
      });
    }
  });
  const positional = (prompt: string, ctx: SuperContext) => {
    if (!initial) return;
    initial = false;
    // An initial positional CLI prompt can bypass input hooks. Match argv, not revived history.
    if ((ctx.mode === "print" || ctx.mode === "json" || ctx.mode === "tui") &&
      process.argv.slice(2).some(arg => identity(arg) === identity(prompt))) record(prompt);
  };
  const stop = (aborted: boolean, ctx: SuperContext) => {
    active = undefined;
    if (!submitted.size || (!aborted && ctx.hasPendingMessages?.())) return;
    // OMP schedules a newly created native goal outside its normal message queue.
    const goal = !aborted && activeGoal(ctx);
    const keep = goal && identity(objective(goal));
    for (const input of submitted) if (input !== keep) submitted.delete(input);
  };

  const delivered = (user: Message, latest: Message | undefined, ctx: SuperContext) => {
    // During streaming OMP can deliver the goal context one request before the
    // operator's queued prompt. Only the prompt consumes the submitted keyword.
    if (latest?.role === "custom" && latest.customType === "goal-mode-context" && latest.attribution === "agent") {
      const goal = activeGoal(ctx);
      if (goal && submitted.has(identity(objective(goal))) && matches?.(goal) && messageText(latest).includes(goal)) return true;
    }
    const text = messageText(user);
    const { timestamp } = user;
    const input = objective(text);
    if (submitted.delete(identity(input)) && matches?.(input)) active = { text, timestamp };
    return active?.text === text && active.timestamp === timestamp;
  };
  return { record, positional, stop, delivered };
}
