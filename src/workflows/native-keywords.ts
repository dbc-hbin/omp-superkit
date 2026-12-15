import type { SuperApi, SuperContext } from "./super";

type KeywordRanges = typeof import("@oh-my-pi/pi-coding-agent/session/magic-keywords").magicKeywordRanges;

// OMP masks HTML code elements without pairing their delimiters with user backticks.
export function quoteChillax(text: string, ranges: KeywordRanges): string {
  if (!text.includes("chillax")) return text;
  let result = text;
  for (const { from, to } of [...ranges(text, ["chillax"])].reverse()) {
    result = `${result.slice(0, from)}<code>chillax</code>${result.slice(to)}`;
  }
  return result;
}

type Manager = SuperContext["sessionManager"];
type PositionalPrompt = (text: string, ...options: unknown[]) => Promise<boolean>;
type PositionalTransform = (text: string) => Promise<string> | undefined;
const positionalKey = Symbol.for("omp-superkit.positional-chillax");

export function registerPositionalChillax(pi: SuperApi, transform: (text: string, ctx: SuperContext) => ReturnType<PositionalTransform>) {
  const args = process.argv.slice(2).filter(text => text.includes("chillax"));
  if (!args.length || !pi.pi?.AgentSession) return;
  // OMP's initial positional prompt can reach AgentSession directly, before the input hook.
  const nativeProto = pi.pi.AgentSession.prototype;
  const proto = nativeProto as typeof nativeProto & {
    prompt: PositionalPrompt;
    [positionalKey]?: WeakMap<Manager, PositionalTransform>;
  };
  let pending = proto[positionalKey];
  if (!pending) {
    const transforms = new WeakMap<Manager, PositionalTransform>();
    const prompt = proto.prompt;
    proto.prompt = function (text, ...options) {
      const quoted = transforms.get(this.sessionManager)?.(text);
      return quoted ? quoted.then(input => prompt.call(this, input, ...options)) : prompt.call(this, text, ...options);
    };
    Object.defineProperty(proto, positionalKey, { value: transforms });
    pending = transforms;
  }
  const transforms = pending;
  pi.on("session_start", (_event, ctx) => {
    if (ctx.agent.kind !== "main" || !["print", "json", "tui"].includes(ctx.mode ?? "")) return;
    const manager = ctx.sessionManager;
    transforms.set(manager, text => {
      if (!args.includes(text)) return;
      transforms.delete(manager);
      return transform(text, ctx);
    });
  });
}
