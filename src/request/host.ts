export const PRESET_REGION = /<omp-model-preset>([\s\S]*?)<\/omp-model-preset>/g;

const specialistBrief = [
  "Require no edits for advice or planning.",
  "- `scout`: For external research specify versions and require primary links.",
  "- `sonic`: Supply authoritative inputs, numbered must-do steps, allowed write scope, forbidden deviations and concrete success criteria. Report exceptions with evidence; never guess.",
  "- `reviewer`: Only bugs introduced by the diff, not design, implementation or runtime QA. Supply the diff, affected contracts and existing QA evidence. Preserve the verdict.",
  "- `security-reviewer`: Supply the scope and trust boundaries. Trace inputs through controls to sinks; note coverage gaps. No edits, attack execution or network calls.",
  "Pause affected edits for unresolved trade-offs. Return options, counterexamples, distinguishing checks and an independent recommendation. The parent weighs the evidence and decides.",
].join("\n");

// A short reference can be identical across retries with different model lists.
// Its full first assignment disambiguates those versions without saving entire prompts.
export class TaskEdits {
  private readonly changes = new Map<string, Map<string, string>>();

  record(generated: string, original: string, first = "") {
    const alternatives = this.changes.get(generated) ?? new Map<string, string>();
    alternatives.set(first, original);
    this.changes.set(generated, alternatives);
  }

  restore(text: string) {
    for (const [generated, alternatives] of this.changes) {
      if (!text.includes(generated)) continue;
      for (const [first, original] of alternatives) {
        if (alternatives.size > 1 && !text.includes(first)) continue;
        text = text.replace(generated, () => original);
        break;
      }
    }
    return text;
  }
}

/** The inline and direct forms own the same edits, not the surrounding tool help. */
export function adaptResearchRouting(text: string, edits?: TaskEdits, enabled = true): string {
  if (edits) text = edits.restore(text);
  if (!enabled) return text;
  const comment = text.startsWith("// Spawn `tasks[]` concurrently;") ? "// " : "";
  const heading = (comment ? /\r?\n\/\/ # Available Agents(?=\r?\n)/ : /\r?\n# Available Agents(?=\r?\n)/).exec(text);
  const roster = heading?.index ?? -1;
  const nl = (heading?.[0] ?? text).includes("\r\n") ? "\r\n" : "\n";
  if (roster >= 0 && text.startsWith(comment + "Spawn `tasks[]` concurrently;")) {
    const chains = new Map<string, { agent: string; row: string }>();
    const assignment = /^(\/\/ )?- (`[^`\r\n]+`) \(configured models: ((`@[^`\r\n]+`) = `[^`\r\n]+`(?:, else `[^`\r\n]+`)*; your model if none is usable)\)/gm;
    text = text.slice(0, roster) + text.slice(roster).replace(assignment, (row, prefix: string | undefined, agent: string, chain: string, role: string) => {
      if ((prefix ?? "") !== comment) return row;
      const first = chains.get(chain);
      if (!first) {
        chains.set(chain, { agent, row });
        return row;
      }
      const reference = `${comment}- ${agent} (configured models: ${role}, same models and fallback order as ${first.agent})`;
      // The preceding line may be an independent edit with a different EOL.
      edits?.record("\n" + reference, "\n" + row, "\n" + first.row);
      return reference;
    });
  }
  const nativeRouting = text.includes("Read-only research MUST use `scout` only when files unknown.") ||
    text.includes("Map unknown code via `task`, not reading file after file yourself.");
  const brief = comment + specialistBrief.replaceAll("\n", nl + comment);
  if (!nativeRouting || text.includes(brief)) return text;
  const end = roster < 0 ? text.length : roster;
  const insertion = nl + comment.trimEnd() + nl + brief;
  edits?.record(insertion, "");
  return text.slice(0, end) + insertion + text.slice(end);
}
