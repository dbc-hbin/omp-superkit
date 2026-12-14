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
  const summary = { role: "compactionSummary", timestamp: 1, providerPayload: { type: "anthropicCompaction" } };

  test("Anthropic's native compaction stays first and adjacent to its retained assistant turn", () => {
    expect(rolesAfterHook([summary, { role: "assistant" }, { role: "toolResult" }, { role: "toolResult" }]))
      .toEqual(["compactionSummary", "assistant", "toolResult", "toolResult", "developer"]);
  });

  test("an ordinary turn still gets the reminder right before the user message", () => {
    expect(rolesAfterHook([summary, { role: "assistant" }, { role: "user", timestamp: 2 }]))
      .toEqual(["compactionSummary", "assistant", "developer", "user"]);
  });
});
