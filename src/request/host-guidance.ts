import { hostLayout, type Ranges, type SectionRange } from "./host-layout";
import { nativeChanges, type NativeChange } from "./native-lines";
import type { HostPreset } from "./presets";

interface Splice {
  readonly pos: number;
  readonly end: number;
  readonly text: string;
}

function nativeSplice(body: string, range: SectionRange, edit: NativeChange): Splice | undefined {
  if (!body.startsWith(edit.anchor + edit.original, range.start)) return;
  const pos: number = range.start + edit.anchor.length;
  const end: number = pos + edit.original.length;
  if (end > range.end || body[end] !== "\n") return;
  if (edit.following && !edit.following.test(body.slice(end + 1, range.end))) return;
  return { pos, end, text: edit.projected };
}

function spliceAll(body: string, operations: Splice[]) {
  let result = body;
  for (const { pos, end, text } of operations.sort((a, b) => b.pos - a.pos)) {
    result = result.slice(0, pos) + text + result.slice(end);
  }
  return result;
}

interface Applied {
  readonly change: NativeChange;
  // Offset from the end of the unmarked section. Unlike the native prefix,
  // this remains stable if a hook changes the preceding instruction.
  readonly trailing: number;
}

interface Receipt {
  readonly fragments: ReadonlyMap<string, string>;
  readonly changes: readonly Applied[];
}

function restoreNative(text: string, ranges: Ranges, edits: readonly Applied[]) {
  const operations: Splice[] = [];
  for (const { change, trailing } of edits) {
    const { slot, original, projected, anchor, following } = change;
    const range = ranges.get(slot);
    if (!range) continue;
    const at = text.startsWith(anchor, range.start) ? range.start + anchor.length : -1;
    // Restore an exact emitted line, not a local rule a later hook put there.
    // For a deletion, the surviving suffix locates the gap even after a
    // neighboring line changed. Do not reinsert an already restored line.
    const pos = at >= 0 && text.startsWith(projected + "\n", at)
      ? at : range.end - trailing - projected.length;
    const end = pos + projected.length;
    if (pos < range.start || end > range.end || !text.startsWith(projected + "\n", pos)) continue;
    if (!projected) {
      if (text.startsWith(original + "\n", pos) || text.startsWith(original, pos - original.length)) continue;
      if (following && !following.test(text.slice(end + 1, range.end))) continue;
    }
    operations.push({ pos, end, text: original });
  }
  return spliceAll(text, operations);
}

// Each receipt describes one actual projection. Never combine fragments from
// different requests: older payloads can be replayed after a fallback.
function matchReceipt(text: string, ranges: Ranges, receipt: Receipt) {
  const operations: Splice[] = [];
  let size = 0;
  for (const [slot, fragment] of receipt.fragments) {
    const range = ranges.get(slot);
    if (!range) return;
    const pos = text.lastIndexOf(fragment, range.end - fragment.length);
    if (pos < range.start || pos + fragment.length > range.end) return;
    operations.push({ pos, end: pos + fragment.length, text: "" });
    size += fragment.length;
  }
  // An unchanged set of additions can accompany distinct native edits.
  // Prefer the receipt whose exact replacement is still on the wire.
  for (const { change } of receipt.changes) {
    const range = ranges.get(change.slot);
    if (!range || !change.projected) continue;
    const pos = text.indexOf(change.projected + "\n", range.start);
    if (pos >= range.start && pos < range.end) size++;
  }
  return { operations, size, receipt };
}

/** Refresh only projections issued for this native host in the current turn. */
export function createHostProjection(base: string | undefined, preset?: HostPreset, guidance = "") {
  if (!base || base.includes("<omp-model-preset>")) return;
  const layout = hostLayout(base);
  if (!layout) return;
  const { identity, original, locate, source } = layout;
  const receipts: Receipt[] = [];
  const plainHeads = new Set<string>();

  function insert(body: string, { ranges, boundary }: typeof original, profile: HostPreset | undefined, tools: string) {
    if (!profile && !tools) {
      plainHeads.add(body.slice(0, boundary));
      return body;
    }
    const changes: Applied[] = [];
    const operations: Splice[] = [];
    const fragments = new Map<string, string>();
    function append(slot: string, text: string) {
      const key = ranges.has(slot) ? slot : "engineering";
      fragments.set(key, (fragments.get(key) ?? "") + "\n\n<omp-model-preset>\n" + text + "\n</omp-model-preset>");
    }
    if (profile?.remove || profile?.replace) {
      for (const change of nativeChanges(profile, source)) {
        const range = ranges.get(change.slot);
        if (!range) continue;
        const operation = nativeSplice(body, range, change);
        if (!operation) continue;
        changes.push({ change, trailing: range.end - operation.end });
        operations.push(operation);
      }
      for (const [slot, rules] of Object.entries(profile.replace ?? {})) {
        for (const rule of rules) {
          if (rule.fallback && !changes.some(({ change }) => change.slot === slot && change.original === "\n" + rule.from)) {
            append(slot, rule.fallback);
          }
        }
      }
    }
    for (const [slot, text] of Object.entries(profile?.sections ?? {})) {
      if (text) append(slot, text);
    }
    if (tools) fragments.set("engineering", (fragments.get("engineering") ?? "") + "\n\n" + tools);
    for (const [slot, text] of fragments) {
      const range = ranges.get(slot);
      if (range) operations.push({ pos: range.end, end: range.end, text });
    }
    if (!receipts.some(previous => previous.fragments.size === fragments.size &&
        previous.changes.length === changes.length &&
        changes.every(({ change, trailing }, i) => previous.changes[i]?.change.projected === change.projected &&
          previous.changes[i]?.change.slot === change.slot && previous.changes[i]?.trailing === trailing) &&
        [...fragments].every(([slot, text]) => previous.fragments.get(slot) === text))) {
      receipts.push({ fragments, changes });
    }
    return spliceAll(body, operations);
  }

  function refresh(text: string, profile?: HostPreset, tools = "") {
    for (let start = text.indexOf(identity); start >= 0; start = text.indexOf(identity, start + 1)) {
      if (start && !/\r?\n\r?\n$/.test(text.slice(0, start))) continue;
      const body = text.slice(start);
      const live = locate(body);
      if (!live) continue;
      let match: ReturnType<typeof matchReceipt>;
      for (const receipt of receipts) {
        const candidate = matchReceipt(body, live.ranges, receipt);
        if (candidate && (!match || candidate.size > match.size)) match = candidate;
      }
      if (!match && !plainHeads.has(body.slice(0, live.boundary))) continue;
      let native = body;
      if (match) {
        native = spliceAll(body, match.operations);
        if (match.receipt.changes.length) {
          const unmarked = locate(native);
          if (!unmarked) continue;
          native = restoreNative(native, unmarked.ranges, match.receipt.changes);
        }
      }
      const clean = native === base ? original : locate(native);
      if (!clean) continue;
      return { text: text.slice(0, start) + insert(native, clean, profile, tools), start };
    }
  }

  return { initial: insert(base, original, preset, guidance), refresh };
}

/** Never rewrite native execution mechanics or user-authored descriptions. */
export function adaptToolGuidance(name: string, text: string): string {
  if (name === "goal" && text.startsWith("Manage active goal-mode objective.")) {
    return text.replace("- `pause`: stops continuation while blocked on the user.",
      "- `pause`: only for an explicit whole-goal stop or an evidenced external blocker that leaves no authorized work. Continue through questions, corrections and partial failures. Do not use `ask` to confirm a pause; report the specific blocker and what would unblock it.");
  }
  if (name === "eval" && text.startsWith("One cell per call;")) {
    return text.replace("For 2+ independent items, use a named `workpool()`; results auto-deliver.", "`workpool()` results auto-deliver.");
  }
  return text;
}

/** Only native-owned mode records use this projection; user text is never scanned for notice-shaped prose. */
export function adaptOrchestrateNotice(text: string): string {
  return text
    .replace(" Re-read source documents; NEVER work from memory.", "")
    .replace("after last green phase, rerun full gates;", "after the last phase, use current verification evidence;");
}
