import { expect, test } from "bun:test";
import { classifyRequest } from "../../src/workflows/request-intent";
import { superRequest } from "../../src/workflows/super";

const scope = (prompt: string) => classifyRequest(superRequest(prompt.replace(/^\s*\/goal\s+/i, "")));

test.each([
  "Investigate only; report findings without edits.",
  "Just explain why this happens.",
  "Explain how to fix the login error.",
  "어떻게 수정해?",
  "어떻게 수정해",
  "이 코드를 어떻게 수정해?",
  "Review the proposed change.",
  "Report findings without any code changes.",
  "Do not modify any files.",
  "Do not modify any files yet.",
  "Do not implement for now.",
  "Do not change any code until I approve.",
  "/super-run Do not modify any files yet.",
  "/super-run workflowz <code>chillax</code> Do not modify any files yet.",
  "/refactor Do not implement for now.",
  "/super-run 아직 수정하지 마.",
  "수정하지 말고 원인만 분석해.",
  "코드는 수정하지 말고 원인만 분석해.",
  "코드는 아직 수정하지 말고 원인만 분석해.",
  "계획만 세워줘.",
  "캐시 설계안만 만들어줘.",
  "기능 구현 계획을 먼저 작성해줘.",
  "구현 방법만 알려줘.",
  "설계만 해줘. 코드 작성은 하지 마.",
  "어떻게 구현해 줘야 할지 설계만 해줘.",
  "그다음 구현해 줘야 할지 설계만 해줘.",
  "Build a migration plan.",
  "Could you create a design proposal for the cache?",
  "Can you help me sketch a design for the cache?",
  "Would you mind writing a test plan?",
  "Create a plan to add a cache and update its tests.",
  "Create a plan for how to add a cache and update its tests.",
  "Plan how to add tests and update the fixtures.",
  "Design a cache; do not write any code.",
  "Design only: how should we add tests?",
  "Design only. Show how you would verify behavior through the CLI.",
  "Write up a status report on the change.",
  "Please write release notes for the code.",
  "Fix the parser. Please do not edit any files.",
  "이 코드가 왜 필요한지 설명해줘.",
  "/super-plan fix login",
  "/super-plan Fix login and add tests. Plan only.",
  "/super-research Fix login and update the client.",
  "/skill:super-plan fix login",
  "/skill:super-research implement alternatives",
  "/skill:improve-task-prompt /super-plan migrate the database",
  "/skill:reframe-with-domain-terms Build the migration tool.",
  "/skill:restate-user-intent Fix the login error.",
  "/skill:unslop /super-plan migrate the database.",
  "/unslop Fix the login error.",
  "super-research implement alternatives",
  "super-graph workflowz Explain the login failure.",
  "orchestrate Explain the login failure.",
  "/super-run report findings without edits",
  "/refactor Just explain the parser.",
  "/super-run Explain the approved plan.",
])("keeps prewalk disabled for restricted deliverables: %s", prompt => {
  expect(scope(prompt)).toBe("restricted");
});

test.each([
  "Investigate why login fails and fix it.",
  "왜 깨지는지 확인하고 고쳐줘.",
  "설명만 하지 말고 수정해.",
  "Don't just explain, implement the fix.",
  "그럼 그 방식으로 구현해",
  "그 기능 구현해라.",
  "이 기능을 구현해 주실 수 있나요?",
  "캐시를 만들어 줘.",
  "코드를 바꿔줘.",
  "캐시 구현 부탁해.",
  "캐시 구현 부탁드립니다",
  "캐시 기능 추가 좀 해줘",
  "캐시 지원을 넣어줄 수 있어?",
  "로그인 붙일 수 있어?",
  "캐시 코드 짜줘.",
  "회귀 테스트를 작성해줘.",
  "테스트를 짜줘",
  "설계만 하지 말고 구현해줘.",
  "설계안을 만들고 나서 실제 기능을 구현해줘.",
  "캐시를 설계해 주고 바로 구현도 해줘.",
  "Would you implement the cache?",
  "Could you please create a cache?",
  "Can you help me implement the cache?",
  "Would you mind implementing this?",
  "Please write a Redis client.",
  "Please write a serializer.",
  "Write a validator.",
  "Can you code the login flow?",
  "Can you write a parser?",
  "Could you write src/cache.ts?",
  "Make the parser accept empty lines.",
  "Write a regression test for the parser.",
  "Build a tool that generates reports.",
  "Write a design proposal and then implement it.",
  "Create a design for login and implement it.",
  "Create a plan to add a cache and implement it.",
  "Draft a plan for the cache, then build it.",
  "어떻게 수정해? Fix the parser.",
  "Please refactor the parser.",
  "Refactor the parser.",
  "/refactor the parser",
  "super-graph workflowz Fix the login failure.",
  "Implement the fix without changes to the public API.",
  "Fix login. Do not modify unrelated files.",
  "공개 API는 변경하지 말고 버그 고쳐줘.",
  "아직 공개 API는 변경하지 말고 버그 고쳐줘.",
  "super fix the login error",
  "/goal super implement the feature",
  "/super-run local://approved-plan.md",
  "/skill:super-run local://approved-plan.md",
  "/super-plan plan this, then implement it",
  "/super-plan Create a design and implement it.",
  "/skill:super-plan 계획 세우고 구현해",
])("restores prewalk only for clear implementation requests: %s", prompt => {
  expect(scope(prompt)).toBe("implementation");
});

test.each([
  "Look into login.",
  "로그인 확인해줘.",
  "이 기능을 구현할 수 있나요?",
  "Is it possible to implement the cache?",
  "Write a note about the parser.",
  "Write a note for the Redis client.",
  "Write a client email.",
  "Code is already checked in.",
  "continue",
  "계속해",
  "super",
  "/custom-workflow local://approved-plan.md",
  "orchestrate",
  "superstack",
  "/superstack",
  "/superstack off",
  "superstack off",
  "/skill:superstack",
  "/skill:superstack off",
  'What does "/superstack fix login" do?',
  'The example says "fix login" and "investigate only".',
  "> Just explain this.\n\n`implement the fix`",
  "```text\n/super-plan fix login\n```\n\nWhat does that command do?",
  "[Worker -> Main] Implement the fix.",
])("preserves the current task scope for ambiguous or reference text: %s", prompt => {
  expect(["restricted", "implementation"]).not.toContain(scope(prompt));
});

test.each(["superstack", "/superstack", "/skill:superstack"])("passes only the opaque task to Prewalk: %s", prefix => {
  const task = "REQUEST-ID-9417";
  const request = superRequest(`${prefix} ${task}`);
  expect(request.text.slice(request.invocationLength)).toBe(task);
});

test("native skill reference bodies cannot change the user's task scope", () => {
  const expanded = (name: string, args?: string) =>
    `[IMPORTANT: User invoked the "${name}" skill; follow its instructions.]\n` +
    "Implement the fix. Just explain. /super-run\n" +
    "[Skill directory: /tmp/skills/" + name + "]\n" +
    "Resolve relative paths in this skill against its directory." + (args === undefined ? "" : `\nUser: ${args}`);
  for (const name of ["super-plan", "super-research"]) {
    expect(scope(expanded(name, "fix login"))).toBe("restricted");
    expect(scope(expanded(name, "plan, then implement it"))).toBe("implementation");
  }
  expect(scope(expanded("debugging", "Investigate only."))).toBe("restricted");
  expect(scope(expanded("debugging", "Fix the login error."))).toBe("implementation");
  expect(scope(expanded("debugging", "workflowz Explain the error."))).toBe("restricted");
  expect(scope(expanded("debugging"))).toBeUndefined();
  expect(scope(expanded("superstack"))).toBeUndefined();
  expect(scope(expanded("superstack", "Confirm receipt."))).toBeUndefined();
});
