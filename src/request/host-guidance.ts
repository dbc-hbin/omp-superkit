import { PRESET_OPENING, PRESET_REGION, taskWorkerSelection } from "./host";

// Change only defaults we still recognize in the live block. When undoing a
// removal, use the following native line as an anchor, not as replacement text.
function projectRule(live: string, native: string, rule: string, reduced: string, active: boolean, previous?: boolean): string {
  const boundary = rule.startsWith("\n# ") ? "\n# " : "\n";
  const matches = (text: string, value: string) => {
    const index = text.indexOf(value);
    const end = index + value.length;
    return index >= 0 && (end === text.length || text.startsWith(boundary, end));
  };
  if (active === previous || !matches(native, rule)) return live;
  const from = active ? rule : reduced;
  const to = active ? reduced : rule;
  if (from) return matches(live, from) ? live.replace(from, () => to) : live;
  const lines = live.split("\n");
  if (live.includes(rule) || lines.includes(rule.split("\n")[1])) return live;
  const following = native.slice(native.indexOf(rule) + rule.length).split("\n");
  for (const line of following) {
    if (!line) continue;
    const at = lines.indexOf(line);
    if (at >= 0) {
      lines.splice(at, 0, rule.slice(1));
      return lines.join("\n");
    }
  }
  return live + rule;
}

// A hook may recreate a suppressed heading with its own body. Only replace
// whole sections when unmodified; otherwise merge just the native defaults.
function projectSection(live: string, native: string, section: string, active: boolean, retained?: string): string {
  const heading = section.slice(0, section.indexOf("\n", 1));
  const start = live.indexOf(heading + "\n");
  if (start < 0) return retained ? live : projectRule(live, native, section, "", active);
  const next = live.indexOf("\n# ", start + heading.length);
  const end = next < 0 ? live.length : next;
  let current = live.slice(start, end);
  if (!retained && current === section) return active ? live.slice(0, start) + live.slice(end) : live;
  for (const [block, line] of section.slice(heading.length).matchAll(/([^\n]+)(?:\n(?=\n|$))*/g)) {
    if (line !== retained) current = projectRule(current, section, `\n${block}`, "", active);
  }
  return live.slice(0, start) + current + live.slice(end);
}

/** previousProfile is the incoming model profile, null for native, or unknown for standalone projections. */
export function projectHostGuidance(text: string, source: string, modelGuidance: boolean, originalBehavior?: string, previousProfile?: string | null): string {
  const role = /\n([§⁂]) Role\n/.exec(source);
  // Headerless native templates reach here only after replaceHostBehavior has
  // recognized their opening and installed our marker at the start.
  const headerless = source.search(PRESET_OPENING) === 0;
  if (!role && !headerless) return text;
  const roleBodyStart = role ? role.index + role[0].length : 0;
  if (!text.startsWith(source.slice(0, roleBodyStart))) return text;
  const [region] = text.slice(roleBodyStart).matchAll(PRESET_REGION);
  if (region?.index !== 0) return text;
  const marker = role?.[1] ?? "⁂";
  const policyAt = source.indexOf(`\n${marker} Tool Policy\n`);
  const workflowAt = source.indexOf(`\n${marker} Workflow\n`, policyAt);
  const deliveryAt = source.indexOf(`\n${marker} Delivery\n`, workflowAt);
  if (policyAt < 0 || workflowAt <= policyAt) return text;
  const previous = previousProfile === undefined ? undefined : previousProfile !== null;
  const nativePolicy = source.slice(policyAt, workflowAt);
  const policyRegion = new RegExp(`\\n${marker} Tool Policy(?=\\n)[\\s\\S]*?(?=\\n${marker} Workflow\\n)`);
  let result = text.replace(policyRegion, policy => {
    if (previous === modelGuidance) return policy;
    // OMP advertises HTML embeds conditionally in Engineering, inside the role
    // replaced by the model profile. Keep those actual client instructions;
    // fallback restores the original role (which already contains them).
    const engineering = originalBehavior?.split("\n# Engineering\n")[1]?.split(/\n# /, 1)[0];
    const embed = engineering?.match(/^  - Picture that exists [^\n]*`<iframe src=[^\n]+(?:\n    - [^\n]+)*/m)?.[0];
    // Keep native entry points without bringing back batching and readback defaults.
    for (const [section, heading, body] of nativePolicy.matchAll(/\n# (General|Exploration)\n([\s\S]*?)(?=\n# |$)/g)) {
      const rule = heading === "General"
        ? body.match(/^- \*\*Direct entry\.\*\* [^\n]+/m)?.[0]
        : body.match(/^- Path from an import or config\? [^\n]+/m)?.[0];
      policy = projectSection(policy, nativePolicy, section, modelGuidance, rule);
    }
    // Delegation contains host-selected permissions and gates, not just preferences.
    // Keep those gates first, then expose the same worker selection as the
    // task tool even when the model dispatches through Eval.
    const selection = `\n\n${taskWorkerSelection}\n`;
    const inline = embed && `\n# Inline HTML\n${embed.trimStart()}\n`;
    if (!modelGuidance && inline) policy = policy.replace(inline, "");
    const delegation = /\n# Delegation(?=\n|$)[\s\S]*?(?=\n# |$)/;
    const original = nativePolicy.match(delegation)?.[0];
    if (original) policy = policy.replace(delegation, section => {
      const preference = "\nDelegation preferred. Once design settles, SHOULD fan substantial work to `task`; multi-file changes, refactors, features, tests, investigations strong candidates. Judge small single-file/interactive work.";
      if (!modelGuidance) section = section.replace(selection, "");
      const gates = projectRule(section, original, preference, "", modelGuidance);
      return modelGuidance && !gates.includes(taskWorkerSelection) ? gates + selection : gates;
    });
    if (modelGuidance && inline && !policy.includes(inline)) policy += inline;
    return policy;
  });
  if (deliveryAt > workflowAt) {
    const nativeWorkflow = source.slice(workflowAt, deliveryAt);
    const workflowRegion = new RegExp(`\\n${marker} Workflow(?=\\n)[\\s\\S]*?(?=\\n${marker} Delivery\\n)`);
    result = result.replace(workflowRegion, workflow => {
      if (previous !== modelGuidance) {
        for (const [section] of nativeWorkflow.matchAll(/\n# (?:2\. Verify|3\. Cleanup)\n[\s\S]*?(?=\n# |$)/g)) {
          workflow = projectSection(workflow, nativeWorkflow, section, modelGuidance);
        }
      }
      // Recognize coverage in the active profile, never a model-name allowlist.
      const editing = /\n# 1\. Before Editing(?=\n|$)[\s\S]*?(?=\n# \d\. |$)/;
      const original = nativeWorkflow.match(editing)?.[0];
      if (!original) return workflow;
      return workflow.replace(editing, before => {
        const runtime = source.slice(source.indexOf(`\n${marker} Runtime\n`), policyAt);
        if (runtime.includes("Matching skill → MUST read skill://<name> first.")) {
          before = projectRule(before, original, "\n- Read relevant skills first.", "", modelGuidance, previous);
          before = projectRule(before, original, "\n- Read relevant skills and rules first.", "\n- Read relevant rules first.", modelGuidance, previous);
        }
        const reuse = (profile: string) => profile.includes("Use the existing conventions and preserve behavior outside the request.")
          || (/\b(?:[Bb]uild|built) on the code that already does the job(?: instead of (?:adding )?|, not )a parallel copy/.test(profile)
            && /(?:fit new behavior|fitted) into the structure that is there/.test(profile));
        const todos = (profile: string) => /Todo discipline:[^\n]*(?:update the list when scope shifts|drive every transition the moment it happens)[^\n]*Trivial single-step asks need (?:no todo list|none)\./.test(profile)
          || (profile.includes("move each the instant its state changes") && profile.includes("A one-step ask or a question gets no list."));
        for (const [rule, covers] of [
          ["\n- Reuse existing patterns; NEVER add a second convention.", reuse],
          ["\n- Update todos; skip trivial requests.", todos],
        ] as const) {
          before = projectRule(before, original, rule, "", modelGuidance && covers(region[1]), previousProfile === undefined ? undefined : covers(previousProfile ?? ""));
        }
        return before;
      });
    });
  }
  const criticalRegion = new RegExp(`\\n${marker} Critical\\n<critical>[\\s\\S]*?<\\/critical>`);
  const originalCritical = criticalRegion.exec(source)?.[0];
  if (originalCritical !== undefined && modelGuidance !== previous) {
    result = result.replace(criticalRegion, critical => {
      const limits = originalCritical.match(/\n[^\n]*session limits, token budgets, or effort estimates[^\n]*/)?.[0];
      if (limits) critical = projectRule(critical, originalCritical, limits, limits.replace("token budgets, or ", ""), modelGuidance);
      const reAudit = originalCritical.match(/\n- NEVER re-audit applied edit[^\n]*/)?.[0];
      return reAudit ? projectRule(critical, originalCritical, reAudit, "", modelGuidance) : critical;
    });
  }
  return result;
}

/** Native mechanics remain authoritative; only the active profile can own duplicate requirements. */
export function adaptToolGuidance(name: string, text: string, profile: string): string {
  if (name === "goal" && text.startsWith("Manage active goal-mode objective.")) {
    return text.replace("- `pause`: stops continuation while blocked on the user.",
      "- `pause`: only for an explicit whole-goal stop or an evidenced external blocker that leaves no authorized work. Continue through questions, corrections and partial failures. Do not use `ask` to confirm a pause; report the specific blocker and what would unblock it.");
  }
  if (name === "eval" && text.startsWith("One cell per call;")) {
    return text.replace("For 2+ independent items, use a named `workpool()`; results auto-deliver.", "`workpool()` results auto-deliver.");
  }
  if (name === "bash" && text.startsWith("Persistent bash ")) {
    const shell = profile.includes("Each bash call starts in the session working directory.")
      ? text.replace(/^(Persistent bash [^\r\n]+\r?\n)Each call starts in the session cwd with /, "$1Runs with ") : text;
    if (!profile.includes("follow the native `wait` guidance") || !profile.includes("Do not poll, sleep, or repeatedly read status while waiting.")) return shell;
    return shell.replace(/^Need a job's outcome\? Use `wait`, not `sleep; tail` or `while pgrep`\. (?=A build lock\? Run the build; let it wait on the lock\.$)/m, "");
  }
  if (name === "todo" && text.startsWith("`todo` NEVER takes a turn of its own:")) {
    text = text.replace(" (parallel tool calls)", "");
    if (/Never make a todo-only turn: (?:(?:send|emit) todo in the same response as the next real tool call|pair the update with the next real action)\.|Pair todo updates with the next real action, not a todo-only turn\./.test(profile)) {
      text = text.replace(/^`todo` NEVER takes a turn of its own: emit it in the same response as your next real tool call, (`init` beside the first read or action, `done`\/`start` beside the next action or check\.) A response whose only call is `todo` wastes a full model round trip\.(?=\n|$)/, "$1");
    }
    return text;
  }
  return text;
}

/** Only native-owned mode records use this projection; user text is never scanned for notice-shaped prose. */
export function adaptOrchestrateNotice(text: string): string {
  return text
    .replace(" Re-read source documents; NEVER work from memory.", "")
    .replace("after last green phase, rerun full gates;", "after the last phase, use current verification evidence;");
}
