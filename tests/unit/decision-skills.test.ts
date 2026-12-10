import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerDecisionSkills } from "../../src/workflows/decision-skills";
import { messageText, nativeSkillPrompt } from "../../src/workflows/native-skill";
import type { SuperApi, SuperContext } from "../../src/workflows/super";

type Message = Record<string, unknown>;
type Hook = (event: never, ctx: SuperContext) => unknown;
const skillRoot = fileURLToPath(new URL("../../skills/", import.meta.url));
const shipped = (id: string) => readFileSync(join(skillRoot, "superstack", "references", "principles", `${id}.md`), "utf8").trim();
const user = (content: string) => ({ role: "user", attribution: "user", content });

function decisionHook() {
  const hooks = new Map<string, Hook>();
  const context: SuperContext = {
    cwd: ".",
    agent: { kind: "main" },
    sessionManager: { getSessionId: () => "decision-test", getBranch: () => [] },
    ui: { notify() {} },
  };
  const api: Pick<SuperApi, "on" | "getActiveTools"> = {
    on: (event, hook) => { hooks.set(event, hook as Hook); },
    getActiveTools: () => ["read", "edit", "write"],
  };
  registerDecisionSkills(api, skillRoot, () => true, (_ctx, name) => name === "superstack" || name === "debugging");
  return {
    project(messages: Message[]): string {
      const output = hooks.get("context")?.({ messages } as never, context) as { messages: Message[] } | undefined;
      return (output?.messages ?? messages).map(messageText).join("\n");
    },
  };
}

test.each([
  ["Keep the public API unchanged.", true],
  ["Design only. Do not implement it yet.", false],
])("queued input updates the whole current request: %s", (followup, includesEdit) => {
  const projected = decisionHook().project([user("Implement the cache."), user(followup)]);
  expect(projected.includes(shipped("subtract-before-you-add"))).toBe(includesEdit);
});

test.each([
  ["/scratch/project/.omp/skills/debugging", false],
  [join(skillRoot, "debugging"), true],
])("only the shipped debugging skill contributes its default principle: %s", (directory, ownsSkill) => {
  const message = {
    role: "custom",
    customType: "skill-prompt",
    attribution: "user",
    details: { name: "debugging", path: join(directory, "SKILL.md") },
    content: nativeSkillPrompt("debugging", "Local procedure", directory, "Compare the two explanations."),
  };
  const projected = decisionHook().project([message]);
  expect(projected.includes(shipped("fix-root-causes"))).toBe(ownsSkill);
});
