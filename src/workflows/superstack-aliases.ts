import type { SuperApi } from "./super";

type Item = { value: string; label: string; description?: string };
type Suggestions = { items: Item[]; prefix: string } | null;
type Delegate = (...args: never[]) => unknown;
export interface Picker {
  getSuggestions(lines: string[], line: number, column: number, signal?: AbortSignal, partial?: Delegate): Promise<Suggestions>;
  trySyncSlashCompletion?(prefix: string): Suggestions;
  applyCompletion: Delegate;
  getInlineHint?: Delegate;
  trySyncInlineReplace?: Delegate;
  trySyncMidPromptSlashCompletion?: Delegate;
  trySyncModelMentionCompletion?: Delegate;
  getForceFileSuggestions?: Delegate;
  shouldTriggerFileCompletion?: Delegate;
}

export function registerStackAliases(pi: SuperApi, aliases: ReadonlyMap<string, Parameters<SuperApi["registerCommand"]>[1]>) {
  // getCommands is live only after the factories have run. Let another owner
  // win in either load order; /skill:<name> remains independently addressable.
  pi.on("session_start", (_, ctx) => {
    const registered = pi.getCommands();
    const items: Item[] = [];
    for (const [name, command] of aliases) {
      if (registered.some(entry => entry.name === name)) continue;
      pi.registerCommand(name, command);
      items.push({ value: name, label: name, description: command.description });
    }
    if (!items.length || ctx.mode !== "tui") return;

    // The TUI takes its first command snapshot before session_start. Complete
    // only our late additions until a native picker refresh includes them.
    function complete(prefix: string, current: Suggestions): Suggestions {
      const token = /^\s*\/([\w-]*)$/.exec(prefix)?.[1]?.toLowerCase();
      if (token === undefined || (current && current.prefix !== prefix)) return current;
      const existing = current?.items ?? [];
      const extra = items.filter(item => item.value.startsWith(token) && !existing.some(row => row.value === item.value));
      if (!extra.length) return current;
      const at = existing.findIndex(row => !row.value.startsWith(token));
      return { prefix, items: at < 0 ? existing.concat(extra) : [...existing.slice(0, at), ...extra, ...existing.slice(at)] };
    }
    ctx.ui.addAutocompleteProvider?.(base => ({
      async getSuggestions(lines, line, column, signal, partial) {
        const current = await base.getSuggestions(lines, line, column, signal, partial);
        return signal?.aborted || line !== 0 ? current : complete(lines[line].slice(0, column), current);
      },
      trySyncSlashCompletion: prefix => complete(prefix, base.trySyncSlashCompletion?.(prefix) ?? null),
      applyCompletion: base.applyCompletion.bind(base),
      getInlineHint: base.getInlineHint?.bind(base),
      trySyncInlineReplace: base.trySyncInlineReplace?.bind(base),
      trySyncMidPromptSlashCompletion: base.trySyncMidPromptSlashCompletion?.bind(base),
      trySyncModelMentionCompletion: base.trySyncModelMentionCompletion?.bind(base),
      getForceFileSuggestions: base.getForceFileSuggestions?.bind(base),
      shouldTriggerFileCompletion: base.shouldTriggerFileCompletion?.bind(base),
    }));
  });
}
