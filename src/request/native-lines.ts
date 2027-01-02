import type { NativeEdits, PresetSections } from "../../prompts/models/catalog";
import { nativeLines } from "../../prompts/models/shared/native";

type Slot = keyof PresetSections;

// Slots contain already-rendered user instructions. A matching line somewhere
// in a slot is not proof of ownership. Only recognize reviewed stock positions.
const delivery = `- NEVER fabricate output; unobserved claims = \`[INFERENCE]\`; report only verification you ran.
- Solve the real ask: no symptom fixes (suppressed errors, special-cased input), no defensive code for states that cannot occur (redundant validation, blanket retries, catch-alls).
- Replacing or renaming existing code? Clean cutover: migrate every caller; remove obsolete code, comments, aliases, re-exports; no shims.
- Done = every requested behavior, end to end. NEVER stubs, placeholders, mocks, no-ops, fake fallbacks, \`TODO\`s, "follow-up"/"MVP" deferrals, narrowed tests, or silently narrowed scope; shrink only with explicit user approval.
- Blocked only when tools can't reach the info; a failed check is not a blocker. Finish reachable work, then state what's missing and what you tried. NEVER ask for info tools can find.`;

interface Target {
  readonly slot: Slot;
  readonly line: string;
  readonly prefix?: string | RegExp;
  readonly next?: RegExp;
}

const targets: readonly Target[] = [
  {
    slot: "engineering",
    line: nativeLines.engineering,
    next: /^- Consider performance, NEVER allocate or copy if not needed, do not compute if avoidable\.(?:\n|$)/,
  },
  {
    slot: "general",
    line: nativeLines.general,
    next: /^- \*\*Direct entry\.\*\* /,
  },
  {
    slot: "before_editing",
    line: nativeLines.before_editing,
    prefix: /^(?:- Read relevant (?:skills|rules|skills and rules) first\.\n)?/,
    next: /^- (?:Exported symbol changes: MUST run `lsp` references first\.|Tool failed or file changed underneath\? Re-read first\.)(?:\n|$)/,
  },
  {
    slot: "verify",
    line: "- About to edit code without knowing the project's checks? Read its manifest's scripts alongside your first reads.",
    prefix: /^Work statically: [^\n]+\n- \*\*Question or investigation:\*\* [^\n]+\n- \*\*Change that keeps behavior\*\* [^\n]+\n- \*\*Behavior change:\*\* [^\n]+\n- \*\*Edge cases the request names\*\* [^\n]+\n- \*\*Asked to verify, optimize, or measure:\*\* [^\n]+\n/,
    next: /^- Unless you see green after your last change, continue the process, NEVER yield\.(?:\n|$)/,
  },
  { slot: "delivery", line: nativeLines.delivery, prefix: delivery + "\n" },
];

export interface NativeChange {
  readonly slot: Slot;
  readonly original: string;
  readonly projected: string;
  readonly anchor: string;
  readonly following?: RegExp;
}

/** Capture only native prefixes, never a user or project suffix. A duplicated
 * operation on one line is ambiguous, so neither edit wins by ordering. */
export function nativeChanges(edits: NativeEdits, section: (slot: Slot) => string | undefined): NativeChange[] {
  const changes: NativeChange[] = [];
  for (const { slot, line, prefix = "", next } of targets) {
    const removals = edits.remove?.[slot]?.filter(value => value === line);
    const replacements = edits.replace?.[slot]?.filter(value => value.from === line);
    if ((removals?.length ?? 0) + (replacements?.length ?? 0) !== 1) continue;
    const to = replacements?.[0]?.to;
    if (to !== undefined && (!to.trim() || /[\r\n]|<\/?omp-/.test(to) || to === line)) continue;
    const body = section(slot);
    if (!body) continue;
    const lead = typeof prefix === "string" ? prefix : prefix.exec(body)?.[0];
    if (lead === undefined) continue;
    const original = lead + line;
    if (!body.startsWith(original) || (body.length > original.length && body[original.length] !== "\n")) continue;
    if (next && !next.test(body.slice(original.length + 1))) continue;
    // Own just the target and its leading newline. The prefix authenticates
    // the original but must never overwrite later changes to adjacent rules.
    changes.push({
      slot,
      anchor: lead ? "\n" + lead.slice(0, -1) : "",
      original: "\n" + line,
      projected: to === undefined ? "" : "\n" + to,
      following: next,
    });
  }
  return changes;
}
