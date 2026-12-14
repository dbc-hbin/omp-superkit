import { describe, expect, test } from "bun:test";
import { registerDecisionSkills } from "../../src/workflows/decision-skills";

type Hook = (event: { messages: { role: string; timestamp?: number }[] }, ctx: unknown) => { messages: { role: string }[] } | undefined;

function rolesAfterHook(messages: { role: string; timestamp?: number }[]): string[] {
  let hook: Hook | undefined;
  registerDecisionSkills(
    { on: (_name: string, handler: Hook) => { hook = handler; }, getActiveTools: () => ["read", "edit"] } as never,
    "/skills", () => false, () => true,
  );
  return hook!({ messages }, {})!.messages.map(message => message.role);
}

describe("decision-skills placement", () => {
  test("a compaction summary stays first so Anthropic accepts its native compaction block", () => {
    expect(rolesAfterHook([{ role: "compactionSummary", timestamp: 1 }, { role: "assistant" }]))
      .toEqual(["compactionSummary", "developer", "assistant"]);
  });

  test("an ordinary turn still gets the reminder right before the user message", () => {
    expect(rolesAfterHook([{ role: "compactionSummary", timestamp: 1 }, { role: "assistant" }, { role: "user", timestamp: 2 }]))
      .toEqual(["compactionSummary", "assistant", "developer", "user"]);
  });
});
