import { readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, sep } from "node:path";
import type { SuperApi, SuperContext } from "./super";
import { createChildRouting } from "./superstack-children";

const reason = "This Superkit skill requires Superstack. Run /superstack to enable it for this branch.";

function realPath(path: string): string {
  try { return realpathSync(path); }
  catch { return path; }
}

export function registerSuperstackSkillGate(pi: SuperApi, skillRoot: string, active: (ctx: SuperContext) => boolean) {
  const catalog = readFileSync(join(skillRoot, "superstack/references/pstack-catalog.md"), "utf8");
  const names = new Set(Array.from(catalog.matchAll(/^- \[`([\w-]+)`\]\(\.\.\/\.\.\/\1\/SKILL\.md\)/gm), match => match[1]));
  const root = realPath(skillRoot);
  // Saved native prompts keep their original paths across skill renames.
  const retiredPrompts = new Set(["recall", "correct"].flatMap(name =>
    [join(root, name, "SKILL.md"), join(skillRoot, name, "SKILL.md")]));
  const prefix = root + sep;
  const principles = join(root, "superstack", "references", "principles");
  const principle = (path: string) => path === principles || path.startsWith(principles + sep);
  const gated = (path: string) => principle(path) || (path.startsWith(prefix) && names.has(path.slice(prefix.length).split(sep, 1)[0]));
  const owns = (path: string) => isAbsolute(path) && (gated(path) || gated(realPath(path)));
  const ownName = (name: string) => names.has(name.slice(name.lastIndexOf("/") + 1));
  const registry = pi.pi?.AgentRegistry;
  const routing = registry && createChildRouting(registry);
  if (routing) pi.on("session_start", (_event, ctx) => routing.start(ctx));

  // OMP keeps manual skills readable and command-completable. Never change its
  // registry: the input hook and our own alias handlers enforce invocation.
  function block(ctx: SuperContext) {
    ctx.ui.notify(reason, "info");
    return { handled: true };
  }
  let dirty = false;
  let warned = false;
  return {
    ownsPrompt: (path: string) => retiredPrompts.has(path) || owns(path),
    ownName,
    block,
    inherited: (ctx: SuperContext) => routing?.active(ctx.sessionManager),
    sync(ctx: SuperContext) {
      routing?.sync(ctx, active(ctx));
      dirty = true;
    },
    refresh(ctx: SuperContext) {
      if (!dirty) return;
      dirty = false;
      const open = active(ctx);
      const updates: Promise<void>[] = [];
      for (const skill of ctx.skills ?? []) {
        // Frontmatter and user manualSkills already hide these, even when open.
        // Each redundant hide can force a full native system prompt rebuild.
        if (skill.hide || !ownName(skill.name) || !owns(skill.filePath)) continue;
        if (!ctx.hideSkill || !ctx.unhideSkill) {
          if (!warned) ctx.ui.notify("OMP skill visibility controls unavailable. Superstack commands are still gated.", "warning");
          warned = true;
          return;
        }
        updates.push(open ? ctx.unhideSkill(skill.name) : ctx.hideSkill(skill.name));
      }
      if (updates.length) return Promise.all(updates).then(() => {});
    },
    input(text: string, ctx: SuperContext) {
      if (active(ctx) || !text.includes("/skill:")) return;
      // Match OMP's leading and inline invocations, including namespaced skills.
      const name = pi.pi?.parseSkillInvocation
        ? pi.pi.parseSkillInvocation(text, [text])?.name : /^\s*\/skill:([^\s]+)/.exec(text)?.[1];
      if (!name || !ownName(name)) return;
      // ctx.skills includes readable skills even when slash commands are disabled.
      const command = pi.getCommands().find(candidate => candidate.source === "skill" && candidate.name === `skill:${name}`);
      if (command?.path && owns(command.path)) return block(ctx);
    },
  };
}
