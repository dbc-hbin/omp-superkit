// SPDX-License-Identifier: MIT

export interface SectionRange {
  readonly start: number;
  readonly end: number;
}

export type Ranges = ReadonlyMap<string, SectionRange>;

const headings = [
  ["general", "# General", /\n# (?:Tool I\/O|Specialized Tools|Exploration|Delegation)\n/],
  ["exploration", "# Exploration", /\n# (?:AST|Separate checkouts|Delegation)\n/],
  ["before_editing", "# 1. Before Editing", /\n# \d+\. /],
  ["verify", "# 2. Verify", /\n# \d+\. /],
] as const;

// Top-level OMP sections are identified in the original, separate system
// block. In particular, a provider joining later messages must not supply a
// missing Delivery, or move its end into a project or specialist assignment.
export function hostLayout(base: string) {
  const headerless = base.startsWith("You are omp's trusted coding assistant.\n\n# Engineering\n");
  const role = headerless ? undefined : /\n([§⁂]) Role\n/.exec(base);
  if (!headerless && !role) return;
  const marker = role?.[1] ?? "⁂";
  const runtime = `\n${marker} Runtime\n`;
  const policy = `\n${marker} Tool Policy\n`;
  const workflow = `\n${marker} Workflow\n`;
  const delivery = `\n${marker} Delivery\n`;
  const critical = `\n${marker} Critical\n`;
  const runtimeAt = base.indexOf(runtime, role?.index ?? 0);
  if (runtimeAt < 0) return;
  const engineering = base.indexOf("\n# Engineering\n", role?.index ?? 0);
  const hasEngineering = engineering >= 0 && engineering < runtimeAt;
  const identity = base.slice(0, hasEngineering ? engineering + "\n# Engineering".length : runtimeAt);
  if (!identity) return;
  const originalWorkflow = base.indexOf(workflow, runtimeAt);
  const lastCritical = base.lastIndexOf(critical);
  // A heading can also occur in a quoted example in Runtime or Workflow.
  // Bind the actual closing section to its turn-start body, not the first hit.
  const closing = lastCritical > originalWorkflow ? base.slice(lastCritical) : undefined;
  const originalDelivery = base.lastIndexOf(delivery, closing ? lastCritical : base.length);
  const hasDelivery = originalDelivery > originalWorkflow;

  function locate(text: string, allowed?: Ranges) {
    const boundary = text.indexOf(runtime, identity.length);
    if (boundary < 0) return;
    const policyAt = text.indexOf(policy, boundary);
    const workflowAt = text.indexOf(workflow, policyAt);
    if (policyAt <= boundary || workflowAt <= policyAt) return;
    if (/\n[§⁂] Runtime\n/.test(text.slice(boundary + 1, workflowAt))) return;
    const ranges = new Map<string, SectionRange>();
    const personality = text.indexOf("\n# Personality\n", identity.length);
    const end = personality >= 0 && personality < boundary ? personality : boundary;
    ranges.set("engineering", { start: identity.length, end });
    let limit = closing ? text.indexOf(closing, workflowAt) : -1;
    if (closing && limit < 0) limit = text.indexOf(critical, workflowAt);
    if (closing && limit < 0) return;
    // Without a closing section never infer an editable end from coalesced
    // text. Legacy templates can still use their bounded policy slots.
    const deliveryAt = hasDelivery && limit >= 0 && (!allowed || allowed.has("delivery"))
      ? text.lastIndexOf(delivery, limit) : -1;
    if (deliveryAt > workflowAt) {
      const after = text.indexOf(`\n${marker} `, deliveryAt + delivery.length - 1);
      if (after > deliveryAt) ranges.set("delivery", { start: deliveryAt + delivery.length - 1, end: after });
    }
    for (const [slot, heading, following] of headings) {
      if (allowed && !allowed.has(slot)) continue;
      const inPolicy = slot === "general" || slot === "exploration";
      const start = inPolicy ? policyAt : workflowAt;
      const stop = inPolicy ? workflowAt : deliveryAt > workflowAt ? deliveryAt : limit;
      if (stop <= start) continue;
      let at = text.indexOf(`\n${heading}\n`, start);
      if (slot === "verify" && (at < 0 || at >= stop)) at = text.indexOf("\n# 2. Hand-off\n", start);
      if (at < 0 || at >= stop) continue;
      const next = text.slice(at + 1, stop).search(following);
      ranges.set(slot, { start: text.indexOf("\n", at + 1), end: next < 0 ? stop : at + 1 + next });
    }
    return { ranges, boundary };
  }

  const original = locate(base);
  if (!original) return;
  return {
    identity, original,
    locate: (text: string) => locate(text, original.ranges),
    source(slot: string) {
      const range = original.ranges.get(slot);
      if (!range || (slot === "engineering" && !hasEngineering)) return;
      if (slot === "delivery" && range.end !== lastCritical) return;
      return base.slice(range.start + 1, range.end);
    },
  };
}
