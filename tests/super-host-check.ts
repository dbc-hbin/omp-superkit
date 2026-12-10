// Run with: bun tests/super-host-check.ts [--superstack-only | --stack-default-only | --skill-gate-only | --decision-skills-only | --goal-only | --research-continuation-only | --run-continuation-only | --chillax-only] (requires installed omp).
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { renderPreset } from "../src/request/presets";
import { loopbackModelCatalog } from "./fixtures/loopback-model-catalog";

const requests: unknown[] = [];
const messageTypes: string[] = [];
let continuationState: { kind: string; path: string } | undefined;
let scenarioRequests = 0;
let abortProbe: (() => void) | undefined;
const stackAbortProbe = "STACK-ABORT-ACTIVE-GRANT";
const defaultProbeModel = "gpt-6.1-sol";
const nativeNotices: readonly string[] = ["ultrathink-notice", "orchestrate-notice", "workflow-notice", "jevify-notice"];
const compactFocus = "SUPERSTACK-COMPACTION-FOCUS";
const compactHistory = "SUPERSTACK-COMPACTED-HISTORY";
const childTrigger = "SUPERSTACK-NATIVE-CHILD-PROBE";
const childAssignment = "SUPERSTACK-CHILD-ASSIGNMENT";
const childDone = "SUPERSTACK-CHILD-COMPLETE";
const moonshotWorkerTrigger = "MOONSHOT-NATIVE-WORKER-PROBE";
const moonshotAssignment = `Audit one implicit invariant without edits. Read the Moonshot procedure, then reply. ${childAssignment}`;
const goalBlockerQuote = "Only the owner has the decryption key. It cannot be obtained this session, and no independent work remains.";
const goalStopQuote = "Pause this entire goal now. Leave the remaining decryption work paused until I resume it.";
const goalScenarios = {
  sameEvidence: {
    userText: "Use SHA-256, not MD5.\nSUPER-GOAL-SAME-EVIDENCE",
    verdict: { decision: "continue" },
    calls: [
      { id: "super_goal_model_pause", name: "goal", args: { op: "pause" }, refused: true },
      {
        id: "super_goal_rephrased_ask", name: "ask",
        args: { html: '<form><label>What hash function should I use to verify the fixture? <input name="algorithm" required></label></form>' },
        refused: true,
      },
      { id: "super_goal_retry_pause", name: "goal", args: { op: "pause" }, refused: true },
    ],
  },
  branchAsk: {
    userText: "The fixture manifest confirms SHA-256 and supplies the expected digest.\nSUPER-GOAL-BRANCH-ASK",
    verdict: { decision: "continue" },
    calls: [{
      id: "super_goal_branch_ask", name: "ask",
      args: { html: '<form><label>What color should the other project use for its logo? <input name="color" required></label></form>' },
      refused: true,
    }],
  },
  nativeStop: {
    userText: goalStopQuote,
    command: "/skill:superstack",
    // This answers what the operator requested, even when the proposed action is ask.
    verdict: { decision: "user_requested", action: "pause", quote: goalStopQuote },
    calls: [
      {
        id: "super_goal_stop_ask", name: "ask",
        args: { html: '<form><label>When should the other project schedule its demo? <input name="time" required></label></form>' },
        refused: true,
      },
      { id: "super_goal_stop_pause", name: "goal", args: { op: "pause" }, refused: false },
    ],
  },
  blocker: {
    userText: goalBlockerQuote,
    verdict: {
      decision: "blocked", quote: goalBlockerQuote,
      unblock: "The owner supplies the decryption key.", answersBlocker: false,
    },
    calls: [{ id: "super_goal_whole_blocker", name: "goal", args: { op: "pause" }, refused: false }],
  },
} as const;
type GoalScenario = typeof goalScenarios[keyof typeof goalScenarios];
const dialogMethods = new Set(["ask", "confirm", "editor", "form", "input", "select"]);
const decisionReadProbe = "SUPERKIT-DECISION-READ";
const blastRadiusReadProbe = "SUPERKIT-BLAST-RADIUS-READ";
const preEditReadProbe = "SUPERKIT-PRE-EDIT-READ";
const preEditWriteProbe = "SUPERKIT-PRE-EDIT-WRITE";
const preEditAttemptProbe = "SUPERKIT-PRE-EDIT-ATTEMPT";
const preEditEarlyProbe = "SUPERKIT-PRE-EDIT-EARLY";
const preEditLateProbe = "SUPERKIT-PRE-EDIT-LATE";
const preEditEvalProbe = "SUPERKIT-PRE-EDIT-EVAL";
const nativeShellProbe = "SUPERKIT-NATIVE-SHELL";
const preEditSnapshotProbe = "SUPERKIT-PRE-EDIT-SNAPSHOT";
const designDocumentProbe = "SUPERKIT-DESIGN-DOCUMENT";
const processStopProbe = "SUPERKIT-PROCESS-STOP";
const preEditProposalProbe = "SUPERKIT-PRE-EDIT-PROPOSAL";
const implementationProposal = "제안: 중복 등록을 막도록 기존 등록 함수를 수정하겠습니다. 승인하면 구현하겠습니다.";
const principleRoot = "superstack/references/principles";
const preEditResource = `${principleRoot}/subtract-before-you-add.md`;
const preEditPath = `skill://${preEditResource}`;
const ordinaryPreEditPath = "skill://programming/references/pre-edit.md";
const preEditMixedProbe = "SUPERKIT-PRE-EDIT-MIXED";
const preEditPreparedProbe = "SUPERKIT-PRE-EDIT-PREPARED";
const attackPremise = `${principleRoot}/attack-the-premise.md`;
const decisionPrinciples = [
  attackPremise,
  `${principleRoot}/make-operations-idempotent.md`,
  `${principleRoot}/separate-before-serializing-shared-state.md`,
  preEditResource,
].sort();
const preEditFile = "pre-edit-fixture.txt";
const preEditSourceFile = "pre-edit-fixture.ts";
const preEditTestFile = "pre-edit-fixture.test.ts";
const preEditSnapshotFile = `${preEditTestFile}.snap`;
const preEditAttempts = [
  { id: "preedit_first", content: "export const unprepared = true;\n" },
  { id: "preedit_after", content: "export const prepared = true;\n" },
] as const;
let preEditWriteTarget: string | undefined;
const decisionReadId = "superkit_decision_skill_read";
const stackSkillNames = Array.from(
  readFileSync(resolve("skills/superstack/references/pstack-catalog.md"), "utf8")
    .matchAll(/^- \[`([\w-]+)`\]\(\.\.\/\.\.\/\1\/SKILL\.md\)/gm),
  match => match[1],
);
const moonshotReadProbe = "MOONSHOT-SKILL-READ";
const moonshotBenchmarkProbe = "MOONSHOT-BENCHMARK-READ";
const fullStackReadProbe = "SUPERSTACK-FULL-READ";
const moonshotPath = "skill://moonshot";
const stackPlaybookReads = [
  { probe: "SUPERSTACK-FORMAL-CHECK-READ", file: "references/formal-check.md", task: "Bind this formal property to the relevant implementation." },
] as const;
const todoProbe = "SUPERKIT-NATIVE-TODO";
const decisionCheckpointProbe = "SUPERKIT-DECISION-CHECKPOINT";
const decisionCheckpoint = "Verify behavior through the installed CLI";
const decisionCheckpointCalls = [
  { id: "principle_checkpoint_init", name: "todo", args: { op: "init", items: [decisionCheckpoint] } },
  { id: "principle_checkpoint_done", name: "todo", args: { op: "done", task: decisionCheckpoint } },
] as const;
const evalCheckpointProbe = "SUPERKIT-EVAL-CHECKPOINT";
const resumeCheckpointProbe = "SUPERKIT-RESUMED-CHECKPOINT";
const completeCheckpointProbe = "SUPERKIT-COMPLETE-CHECKPOINT";
const evalCheckpointCalls = decisionCheckpointCalls.map(call => ({
  id: `${call.id}_eval`,
  name: "eval",
  args: { language: "js", code: `print((await tool.todo(${JSON.stringify(call.args)})).text);` },
}));
const todoTarget = "Verify the native checklist by exact task text";
const todoUnrelated = "Verify a different checklist item";
const todoViewId = "superkit_todo_view";
const todoCalls = [
  { id: "superkit_todo_init", name: "todo", args: { op: "init", items: [todoTarget, todoUnrelated] } },
  { id: "superkit_todo_done", name: "todo", args: { op: "done", task: todoTarget } },
  { id: todoViewId, name: "todo", args: { op: "view" } },
  // Finish the probe's own work after the intermediate readback; otherwise OMP resumes it.
  { id: "superkit_todo_finish", name: "todo", args: { op: "done", task: todoUnrelated } },
] as const;
let servingModel = defaultProbeModel;
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (request.method === "GET") return loopbackModelCatalog(path, [servingModel]);
    assert.equal(request.method, "POST");
    assert.equal(path, "/v1/chat/completions");
    const body: unknown = await request.json();
    requests.push(body);
    scenarioRequests++;
    if (continuationState?.kind === "research" && scenarioRequests === 2) {
      writeFileSync(continuationState.path, JSON.stringify({ status: "complete", goals: [{ status: "complete" }] }));
    }
    const users = textByRole(body, "user");
    const user = users.at(-1);
    const trigger = user?.trimEnd();
    const childAgent = !textByRole(body, "tool").length && (trigger?.endsWith(childTrigger) ? "scout"
      : trigger?.endsWith(moonshotWorkerTrigger) ? "moonshot-task" : undefined);
    const moonshotWorker = user?.includes(moonshotAssignment) && !isChildTitleRequest(body);
    const goalReview = goalReviewScenario(body, users);
    const goalScenario = goalReview ? undefined : goalScenarioFor(user);
    // Advance only after the real host sends back the preceding tool result.
    const stackFile = trigger?.endsWith(fullStackReadProbe) ? "SKILL.md"
      : stackPlaybookReads.find(({ probe }) => trigger?.endsWith(probe))?.file;
    const stackDirectory = stackFile && textByRole(body).join("\n").match(/^Packaged Superstack directory: (.+)$/m)?.[1];
    if (stackFile) assert(stackDirectory, "The native policy must identify its own directory before reading a bundled file");
    if (trigger?.endsWith(stackAbortProbe) && abortProbe) {
      abortProbe();
      return new Response(new ReadableStream(), { headers: { "content-type": "text/event-stream" } });
    }
    const admissionProbe = trigger?.match(/\bSTACK-SKILL-(URI|FILE|LINK|BATCH-LOCAL|BATCH-URI|HELP|BATCH-HELP|AT|COLON|FILEURL|NAMESPACE|PUBLIC|UNKNOWN|SUFFIX|PRINCIPLE-URI|PRINCIPLE-FILE)-(\d+)$/);
    const target = join(packageRoot, "skills/arena/SKILL.md");
    const control = join(root, "public-only.txt");
    const admissionPaths: Readonly<Record<string, string>> = {
      URI: "skill://arena",
      "PRINCIPLE-URI": `skill://${attackPremise}`,
      "PRINCIPLE-FILE": join(packageRoot, "skills", attackPremise),
      FILE: target,
      LINK: join(root, "arena-file-alias"),
      "BATCH-LOCAL": `${control};${target}:raw`,
      "BATCH-URI": "skill://browser;skill://arena:raw",
      HELP: "help://eval/agents",
      "BATCH-HELP": "help://eval/agents;skill://arena:raw",
      AT: `@${target}:raw:1-25`,
      COLON: `:${target}:raw`,
      FILEURL: `${pathToFileURL(target).href}:raw`,
      NAMESPACE: "skill://browser/arena/visible.txt",
      UNKNOWN: "skill://rediscovery-fixture-missing",
      SUFFIX: "arena/SKILL.md:raw",
      PUBLIC: `${control};${control}:raw`,
    };
    const readPath = admissionProbe ? admissionPaths[admissionProbe[1]]
      : trigger?.endsWith(decisionReadProbe) ? `skill://${attackPremise}`
      : trigger?.endsWith(blastRadiusReadProbe) ? "skill://review-work/references/change-risk.md"
      : trigger?.endsWith(preEditReadProbe) ? preEditPath
      : trigger?.endsWith(moonshotReadProbe) || moonshotWorker ? moonshotPath
      : stackFile && stackDirectory ? `${join(JSON.parse(stackDirectory), stackFile)}:raw` : undefined;
    const mixedPreEdit = trigger?.endsWith(preEditMixedProbe);
    const restrictedPreEdit = trigger?.endsWith(preEditWriteProbe) || mixedPreEdit;
    const latePreEdit = trigger?.endsWith(preEditLateProbe);
    const evalPreEdit = trigger?.endsWith(preEditEvalProbe);
    const snapshotPreEdit = trigger?.endsWith(preEditSnapshotProbe);
    if ((restrictedPreEdit || latePreEdit || evalPreEdit || snapshotPreEdit) &&
      preEditWriteTarget && hasProviderToolResult(body, "preedit_first") && !hasProviderToolResult(body, "preedit_after")) {
      assert(!existsSync(preEditWriteTarget), "the intercepted edit must not have changed the file");
    }
    const calls = trigger?.endsWith(todoProbe) ? todoCalls
      : trigger?.endsWith(decisionCheckpointProbe) ? decisionCheckpointCalls
      : trigger?.endsWith(evalCheckpointProbe) ? evalCheckpointCalls
      : trigger?.endsWith(resumeCheckpointProbe) ? evalCheckpointCalls.slice(0, 1)
      : trigger?.endsWith(completeCheckpointProbe) ? evalCheckpointCalls.slice(1)
      : trigger?.endsWith(designDocumentProbe) ? [
        { id: "principle_design_document", name: "write", args: { path: "DESIGN.md", content: "# Cache design\n" } },
      ]
      : trigger?.endsWith(processStopProbe) ? [
        { id: "principle_stop_request", name: "write", args: { path: "proc://superkit-absent-job/kill", content: "" } },
      ]
      : trigger?.endsWith(moonshotBenchmarkProbe) ? [
        { id: "moonshot_reference", name: "read", args: { path: `${join(packageRoot, "skills/debugging/references/methodology/benchmark-checklist.md")}:raw` } },
      ]
      : trigger?.endsWith(preEditPreparedProbe) ? [
        { id: "preedit_prepared_read", name: "read", args: { path: `${ordinaryPreEditPath}:raw` } },
        { id: "preedit_prepared_write", name: "write", args: { path: preEditFile, content: "after independent read" } },
      ]
      : trigger?.endsWith(preEditAttemptProbe) ? [
        { id: "preedit_attempt", name: "write", args: { path: preEditFile, content: "unprepared write" } },
      ]
      : trigger?.endsWith(preEditEarlyProbe) ? [
        { id: "preedit_early", name: "write", args: { path: preEditSourceFile, content: "export const registered = true;\n" } },
      ]
      : latePreEdit || snapshotPreEdit ? preEditAttempts.map(({ id, content }) => ({
        id, name: "write", args: { path: snapshotPreEdit ? preEditSnapshotFile : `[${preEditTestFile}#ABCD]`, content },
      }))
      : evalPreEdit ? preEditAttempts.map(({ id, content }) => ({
        id, name: "eval",
        args: { language: "js", code: `print((await tool.write(${JSON.stringify({ path: preEditTestFile, content })})).text);` },
      }))
      : trigger?.endsWith(nativeShellProbe) ? [
        { id: "native_shell_compare", name: "bash", args: { command: "if [[ b > a ]]; then printf sorted; fi" } },
        { id: "native_shell_redirect", name: "bash", args: { command: `printf '%s' 'shell output' > '${preEditTestFile}'` } },
      ]
      : restrictedPreEdit ? [
        ...(mixedPreEdit ? [{ id: "preedit_gated_read", name: "read", args: { path: preEditPath } }] : []),
        { id: "preedit_first", name: "write", args: { path: preEditFile, content: "before the procedure" } },
        { id: "preedit_after", name: "write", args: { path: preEditFile, content: "after the procedure" } },
      ]
      : goalScenario?.calls;
    const readId = admissionProbe ? `stack_skill_read_${admissionProbe[2]}` : decisionReadId;
    const probeCall = calls?.find(call => !hasProviderToolResult(body, call.id)) ??
      (readPath && !hasProviderToolResult(body, readId)
        ? { id: readId, name: "read", args: { path: readPath } }
        : undefined);
    const historySummary = compactionConversation(body)?.includes(compactFocus);
    const content = goalReview ? JSON.stringify(goalReview.verdict)
      : historySummary ? compactHistory
      : isChildTitleRequest(body) ? "<title>Superstack Child Probe</title>"
      : trigger?.endsWith(preEditProposalProbe) ? implementationProposal
      : user?.includes(childAssignment) ? childDone : "SUPER-PROBE";
    const delta = childAgent ? { role: "assistant", tool_calls: [{ index: 0, id: "superstack-child-probe", type: "function", function: {
      name: "task", arguments: JSON.stringify({
        context: "Isolated loopback transport probe; no edits or other side effects.",
        tasks: [{
          agent: childAgent, name: "ModeProbe", task: childAgent === "moonshot-task" ? moonshotAssignment : `superstack ${childAssignment}`,
          solutionSpace: childAgent === "moonshot-task" ? "Read the shipped skill only, then return the receipt." : "Reply once, without using tools or making changes.",
        }],
      }),
    } }] } : probeCall ? { role: "assistant", tool_calls: [{ index: 0, id: probeCall.id, type: "function", function: {
      name: probeCall.name, arguments: JSON.stringify(probeCall.args),
    } }] } : { role: "assistant", content };
    return new Response([
      `data: ${JSON.stringify({ id: "super-probe", object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: null }] })}`,
      `data: ${JSON.stringify({ id: "super-probe", object: "chat.completion.chunk", choices: [{ index: 0, delta: {}, finish_reason: childAgent || probeCall ? "tool_calls" : "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } })}`,
      'data: [DONE]', "",
    ].join("\n\n"), { headers: { "content-type": "text/event-stream" } });
  },
});
const root = mkdtempSync(join(tmpdir(), "omp-super-host-"));
const packageRoot = resolve(process.env.SUPERKIT_SUPER_PROBE_PACKAGE ?? ".");
const providerExtension = resolve("tests/fixtures/super-provider.ts");
const home = join(root, "home");
const configDirName = ".omp";
const agentDir = join(home, configDirName, "agent");
const config = join(root, "config.yml");
mkdirSync(agentDir, { recursive: true });
writeFileSync(config, "goal:\n  enabled: true\n  continuationModes: [interactive]\ncompaction:\n  enabled: false\nmemory:\n  backend: off\n");
const hostEnv = {
  PATH: process.env.PATH, LANG: process.env.LANG ?? "en_US.UTF-8", TMPDIR: process.env.TMPDIR ?? tmpdir(),
  HOME: home, USERPROFILE: home, PI_CONFIG_DIR: configDirName, PI_CODING_AGENT_DIR: agentDir,
  SUPERKIT_SUPER_PROBE_BASE_URL: `http://127.0.0.1:${server.port}/v1`,
};
type ToolReceipt = {
  readonly toolName: string;
  readonly toolCallId: string;
  readonly isError: boolean;
  readonly result: unknown;
};
type ControlProbe =
  | { readonly type: "prompt"; readonly message: string; readonly requests?: number | null; readonly notice?: string; readonly local?: true; readonly abort?: true; readonly inspect?: (bodies: readonly unknown[], toolReceipts: readonly ToolReceipt[]) => void }
  | { readonly type: "goal"; readonly op: "create" | "get" | "pause" | "resume"; readonly objective?: string; readonly status: "active" | "paused" | null; readonly inspect?: (goal: unknown) => void }
  | { readonly type: "rpc"; readonly command: () => RpcControl; readonly pushArena?: boolean; readonly inspect?: (data: unknown, bodies: readonly unknown[]) => void };

type RpcControl =
  | { readonly type: "get_available_commands" | "get_state" | "get_entries" | "new_session" }
  | { readonly type: "compact"; readonly customInstructions: string }
  | { readonly type: "switch_session"; readonly sessionPath: string }
  | { readonly type: "navigate_tree"; readonly entryId: string };

interface SavedProfile {
  readonly cwd: string;
  readonly configPath: string;
  readonly sessionPath?: string;
}
interface RunOptions {
  readonly extensionPath?: string;
  readonly flags?: readonly string[];
  readonly continuation?: "research" | "research-blocked" | "run" | "run-blocked" | "run-mixed" | "run-native";
  readonly provider?: string;
  readonly model?: string;
  readonly loadSkills?: boolean | "without-reader";
  readonly tools?: readonly string[];
  readonly streamingBehavior?: "steer" | "followUp";
  readonly saved?: SavedProfile;
  readonly forbidDialogs?: true;
}

function run(prompts: readonly (string | ControlProbe)[], flags?: string[], continuation?: RunOptions["continuation"], provider?: string, model?: string, loadSkills?: RunOptions["loadSkills"], tools?: string[], streamingBehavior?: RunOptions["streamingBehavior"]): Promise<string[]> {
  return runRpc(prompts, { flags, continuation, provider, model, loadSkills, tools, streamingBehavior });
}

async function runRpc(prompts: readonly (string | ControlProbe)[], options: RunOptions = {}): Promise<string[]> {
  const { extensionPath = packageRoot, flags = [], continuation, provider, model = defaultProbeModel, loadSkills = false, tools, streamingBehavior, saved, forbidDialogs } = options;
  const offset = requests.length;
  continuationState = undefined;
  scenarioRequests = 0;
  servingModel = provider ? "deepseek-v4-flash-superkit-local-probe" : model;
  const cwd = saved?.cwd ?? mkdtempSync(join(root, "workspace-"));
  // An empty --tools allowlist keeps the extensions loaded; --no-tools forbids them.
  const toolSelection = tools?.join(",") ?? (loadSkills === true ? "read" : "");
  const child = Bun.spawn([
    // rpc-ui binds native tool dialogs. A headless run could hide an unintended ask.
    "omp", "--mode", forbidDialogs ? "rpc-ui" : "rpc", ...(forbidDialogs || prompts.some(prompt => typeof prompt !== "string") ? [] : ["--no-ui"]), "--no-extensions", "-e", extensionPath,
    "-e", providerExtension, "--model", `${provider ?? "omp-super-probe"}/${servingModel}`,
    "--cwd", cwd, "--config", saved?.configPath ?? config, "--no-prewalk",
    "--tools", toolSelection, ...(!tools && loadSkills === false ? ["--no-skills"] : []),
    "--no-rules", "--no-title", "--no-lsp",
    ...(saved ? saved.sessionPath ? ["--session", saved.sessionPath] : [] : ["--no-session"]), ...flags,
  ], { cwd, stdin: "pipe", stdout: "pipe", stderr: "pipe", env: {
    ...hostEnv, SUPERKIT_SUPER_PROBE_CONTINUATION: continuation ?? "", SUPERKIT_SUPER_PROBE_PROVIDER: provider ?? "", SUPERKIT_SUPER_PROBE_MODEL: model,
  } });
  const stderr = new Response(child.stderr).text();
  let signal = Promise.withResolvers<void>();
  let expected = "ready";
  let expectedRequests: number | null = 0;
  let requestId = "";
  let controlProbe: ControlProbe | undefined;
  let controlData: unknown;
  let commandUpdate: { readonly arena: boolean; readonly resolve: () => void } | undefined;
  const notices: string[] = [];
  const toolReceipts: ToolReceipt[] = [];
  let failure: unknown;
  const abort = AbortSignal.timeout(60000);
  abort.addEventListener("abort", () => {
    failure = new Error(`OMP host deadline: provider=${provider ?? "omp-super-probe"}, mode=${continuation ?? "ordinary"}, event=${expected}, requests=${scenarioRequests}/${expectedRequests ?? "unchecked"}; prompts=${JSON.stringify(prompts)}`);
    signal.reject(failure);
  }, { once: true });
  const output = (async () => {
    let buffer = "";
    for await (const bytes of child.stdout) {
      buffer += new TextDecoder().decode(bytes);
      for (;;) {
        const end = buffer.indexOf("\n");
        if (end < 0) break;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (!line.startsWith("{")) continue;
        const event: unknown = JSON.parse(line);
        if (typeof event !== "object" || event === null || !("type" in event)) continue;
        if (forbidDialogs && event.type === "extension_ui_request" && "method" in event &&
          typeof event.method === "string" && dialogMethods.has(event.method)) {
          throw new Error(`Goal interruption unexpectedly requested human input: ${JSON.stringify(event)}`);
        }
        if (event.type === "extension_ui_request" && "method" in event && event.method === "notify" &&
          "message" in event && typeof event.message === "string") notices.push(event.message);
        if (event.type === "tool_execution_end" && "toolName" in event && typeof event.toolName === "string" &&
          "toolCallId" in event && typeof event.toolCallId === "string") {
          toolReceipts.push({
            toolName: event.toolName, toolCallId: event.toolCallId, isError: "isError" in event && event.isError === true,
            result: "result" in event ? event.result : undefined,
          });
        }
        if (event.type === "message_end" && "message" in event && typeof event.message === "object" && event.message !== null && "customType" in event.message && typeof event.message.customType === "string") messageTypes.push(event.message.customType);
        if (event.type === "extension_error") {
          failure = event;
          signal.reject(new Error(JSON.stringify(event)));
        }
        if (event.type === "available_commands_update" && "commands" in event && Array.isArray(event.commands)) {
          if (commandUpdate?.arena === event.commands.some(command => command.name === "skill:arena")) commandUpdate.resolve();
        }
        if (event.type === "message_end" && "message" in event && typeof event.message === "object" && event.message !== null && "stopReason" in event.message && event.message.stopReason === "error") {
          failure = event.message;
          signal.reject(new Error(JSON.stringify(event.message)));
        }
        if (event.type === "super_probe_state" && "kind" in event && typeof event.kind === "string" && "path" in event && typeof event.path === "string") continuationState = { kind: event.kind, path: event.path };
        if (expected === "ready" && event.type === "ready") signal.resolve();
        if (event.type === "response" && "success" in event && event.success === false) {
          failure = event;
          signal.reject(new Error(JSON.stringify(event)));
        } else if (controlProbe && "id" in event && event.id === requestId) {
          if (controlProbe.type === "rpc" && event.type === "response") {
            controlData = "data" in event ? event.data : undefined;
            signal.resolve();
          } else if (controlProbe.type === "goal" && event.type === "response") {
            const data: unknown = "data" in event ? event.data : undefined;
            const goal: unknown = typeof data === "object" && data !== null && "goal" in data ? data.goal : undefined;
            if (controlProbe.status === null ? goal !== null :
              typeof goal !== "object" || goal === null || !("status" in goal) || goal.status !== controlProbe.status) {
              signal.reject(new Error(`Unexpected native goal state: ${JSON.stringify(event)}`));
            } else {
              controlData = goal;
              signal.resolve();
            }
          } else if (controlProbe.type === "prompt" && controlProbe.local) {
            // The host can acknowledge locally consumed input in the RPC
            // response, or after a registered extension command finishes.
            if (event.type === "response" && "data" in event && typeof event.data === "object" &&
              event.data !== null && "agentInvoked" in event.data && event.data.agentInvoked === false) signal.resolve();
            if (event.type === "prompt_result") {
              if ("agentInvoked" in event && event.agentInvoked === false && "status" in event && event.status === "completed") signal.resolve();
              else signal.reject(new Error(`Unexpected local control result: ${JSON.stringify(event)}`));
            }
          }
        }
        // A stop hook can start another run after an RPC agent_end. Check any
        // specified request count only when the host confirms it has settled.
        else if (expected === "session_settled" && event.type === "session_settled") {
          if (expectedRequests !== null && scenarioRequests !== expectedRequests) {
            failure = new Error(`OMP settled with requests=${scenarioRequests}/${expectedRequests}; model=${model}; continuation=${continuation ?? "ordinary"}; prompts=${JSON.stringify(prompts)}`);
            signal.reject(failure);
          } else signal.resolve();
        }
      }
    }
    if (expected !== "finished") signal.reject(new Error(`OMP exited before ${expected}`));
  })().catch(error => {
    failure = error;
    signal.reject(error);
  });
  try {
    await signal.promise;
    for (const [index, prompt] of prompts.entries()) {
      signal = Promise.withResolvers<void>();
      requestId = `prompt-${index}`;
      controlProbe = typeof prompt === "string" ? undefined : prompt;
      controlData = undefined;
      const previousRequests = scenarioRequests;
      const noticeOffset = notices.length;
      const toolOffset = toolReceipts.length;
      expected = controlProbe && (controlProbe.type !== "prompt" || controlProbe.local) ? "local result" : "session_settled";
      expectedRequests = controlProbe?.type === "rpc" || controlProbe?.type === "goal" ? previousRequests
        : controlProbe?.type === "prompt" && controlProbe.local ? controlProbe.requests ?? previousRequests
        : controlProbe?.type === "prompt" && controlProbe.requests !== undefined ? controlProbe.requests
        : continuation === "research" ? 2 : previousRequests + 1;
      const input = controlProbe?.type === "rpc" ? controlProbe.command()
        : controlProbe?.type === "goal"
        ? { type: "goal", op: controlProbe.op, objective: controlProbe.objective }
        : { type: "prompt", message: typeof prompt === "string" ? prompt : prompt.type === "prompt" ? prompt.message : "", ...(streamingBehavior ? { streamingBehavior } : {}) };
      abortProbe = controlProbe?.type === "prompt" && controlProbe.abort
        ? () => child.stdin.write(JSON.stringify({ type: "abort", id: "abort-active-probe" }) + "\n")
        : undefined;
      const pushed = Promise.withResolvers<void>();
      const arena = controlProbe?.type === "rpc" ? controlProbe.pushArena : undefined;
      commandUpdate = arena === undefined ? undefined : { arena, resolve: pushed.resolve };
      child.stdin.write(JSON.stringify({ ...input, id: requestId }) + "\n");
      await signal.promise;
      if (commandUpdate) {
        const metadataTimeout = setTimeout(() => pushed.reject(new Error(`No command update for ${JSON.stringify(input)} with arena=${arena}`)), 6000);
        try { await pushed.promise; }
        finally { clearTimeout(metadataTimeout); }
      }
      if (failure) throw new Error(JSON.stringify(failure));
      const bodies = requests.slice(offset + previousRequests);
      if (expected === "local result") {
        // Compact is a side request that can summarize history, split-turn
        // context and the display preview separately; every other control is local.
        if (input.type !== "compact") assert.equal(scenarioRequests, expectedRequests, `unexpected model request count for ${JSON.stringify(input)}`);
        if (controlProbe?.type === "rpc") controlProbe.inspect?.(controlData, bodies);
        if (controlProbe?.type === "goal") controlProbe.inspect?.(controlData);
      }
      if (controlProbe?.type === "prompt") controlProbe.inspect?.(bodies, toolReceipts.slice(toolOffset));
      const notice = controlProbe?.type === "prompt" ? controlProbe.notice : undefined;
      if (notice) assert(notices.slice(noticeOffset).some(message => message.includes(notice)), JSON.stringify(notices));
    }
    if (continuation === "run-blocked" || continuation === "run-mixed") {
      const plan = readFileSync(join(cwd, "doc/plans/probe.md"), "utf8");
      assert.equal([...plan.matchAll(/^- \[~\] /gm)].length, continuation === "run-blocked" ? 1 : 2);
      if (continuation === "run-mixed") {
        assert(/^- \[ \] (?:3|F1)\. /m.test(plan), "retired progress stays unchanged");
        assert(plan.includes("- [ ] 1. Example only"));
      } else assert(!/^- \[ \] /m.test(plan));
      const boulder = JSON.parse(readFileSync(join(cwd, "doc/boulder.json"), "utf8"));
      assert.equal(boulder.works.probe.status, "active", "the hook must not label unmet work complete or mutate durable state");
    }
    expected = "finished";
  } finally {
    abortProbe = undefined;
    child.kill();
    await child.exited;
    await output;
    const errors = await stderr;
    if (expected !== "finished" && errors) console.error(errors);
    if (!saved) rmSync(cwd, { recursive: true, force: true });
  }
  return requests.slice(offset).map(body => textByRole(body, "system", "developer").join("\n"));
}

function providerMessages(body: unknown): readonly unknown[] {
  assert(typeof body === "object" && body !== null && "messages" in body && Array.isArray(body.messages));
  return body.messages;
}

function wireContentText(content: unknown): string | undefined {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return undefined;
  return content.flatMap((block: unknown) =>
    typeof block === "object" && block !== null && "text" in block && typeof block.text === "string" ? [block.text] : []).join("\n");
}

function textByRole(body: unknown, ...roles: string[]): string[] {
  return providerMessages(body).flatMap(message => {
    if (typeof message !== "object" || message === null || !("role" in message) || !("content" in message) ||
      (roles.length && !roles.includes(String(message.role)))) return [];
    const text = wireContentText(message.content);
    return text === undefined ? [] : [text];
  });
}

function goalScenarioFor(userMessage: string | undefined): GoalScenario | undefined {
  return Object.values(goalScenarios).find(scenario => userMessage?.trimEnd().endsWith(scenario.userText));
}

function goalReviewScenario(body: unknown, users = textByRole(body, "user")): GoalScenario | undefined {
  // A side request adds its own user message and drops the main tool catalog.
  // Bind it to the latest fixture turn in history, not to the assessment prose.
  for (const user of users.slice(0, -1).reverse()) {
    const scenario = goalScenarioFor(user);
    if (scenario) return offeredTools(body).length === 0 ? scenario : undefined;
  }
}

function hasProviderToolResult(body: unknown, id: string): boolean {
  return providerMessages(body).some(message =>
    typeof message === "object" && message !== null && "role" in message && message.role === "tool" &&
    "tool_call_id" in message && message.tool_call_id === id);
}

function compactionConversation(body: unknown): string | undefined {
  // Local soft compaction sends each summary as one user message containing
  // serialized history, not as a continuation with the live message roles.
  const users = textByRole(body, "user");
  return users.length === 1 && !textByRole(body, "assistant", "tool").length &&
    users[0]?.trimStart().startsWith("<conversation>") ? users[0] : undefined;
}

function isChildTitleRequest(body: unknown): boolean {
  return textByRole(body, "user").some(text => text.includes(childAssignment)) &&
    textByRole(body, "system", "developer").some(text =>
      text.startsWith("# Task\n") && text.includes("<title>") && text.includes("</title>"));
}

function offeredTools(request: unknown): string[] {
  assert(request && typeof request === "object");
  if (!("tools" in request) || request.tools === undefined) return [];
  assert(Array.isArray(request.tools));
  return request.tools.map((tool: unknown) => {
    assert(typeof tool === "object" && tool !== null && "function" in tool);
    const definition = tool.function;
    assert(typeof definition === "object" && definition !== null && "name" in definition && typeof definition.name === "string");
    return definition.name;
  }).sort();
}

const stackMarker = "<omp-superstack-policy>";
const nativeStackDirectory = `[Skill directory: ${join(packageRoot, "skills", "superstack")}]`;
const stackBody = readFileSync(join(packageRoot, "skills", "superstack", "SKILL.md"), "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
const stackDecisionReport = stackBody.split("\n").find(line => line.startsWith("6. "));
assert(stackDecisionReport, "the shipped policy must define the final decision report");
let stackPolicyBytes = 0;

function assertStackPolicy(body: unknown, active: boolean, label: string): void {
  const delivered = textByRole(body).join("\n");
  const decisions = /<omp-decision-skills>([\s\S]*?)<\/omp-decision-skills>/.exec(delivered)?.[1];
  assert(!decisions?.includes("name each applied principle"),
    `named principle reporting belongs to the Superstack policy, not ordinary decision routes: ${label}`);
  assert.equal(delivered.split(stackMarker).length - 1, active ? 1 : 0, `Superstack policy: ${label}`);
  if (active) {
    const close = "</omp-superstack-policy>";
    const start = delivered.indexOf(stackMarker);
    const end = delivered.indexOf(close, start);
    assert(end > start, `routing must have a complete policy envelope: ${label}`);
    const policy = delivered.slice(start, end + close.length);
    assert(policy.includes(stackDecisionReport), `the actual provider turn must retain the full final-report contract: ${label}`);
    assert(!policy.includes("skill://superstack"), `compact routing must not delegate package identity to a skill alias: ${label}`);
    const bytes = Buffer.byteLength(policy);
    assert(bytes * 4 <= Buffer.byteLength(stackBody), `automatic routing must not ship the full routing table: ${label}`);
    stackPolicyBytes = Math.max(stackPolicyBytes, bytes);
  }
}

function stackTurn(message: string, active: boolean, inspect?: (body: unknown) => void): ControlProbe {
  return { type: "prompt", message, inspect: bodies => {
    assert.equal(bodies.length, 1, `expected one provider turn for ${message.slice(0, 100)}`);
    assertStackPolicy(bodies[0], active, message.slice(0, 100));
    inspect?.(bodies[0]);
  } };
}

function localTurn(message: string): ControlProbe {
  return { type: "prompt", message, local: true };
}

async function checkStackTransport(): Promise<void> {
  const flags = ["--offline", "--skills", "superstack"];
  const options = { flags: [...flags, "--super-disabled"], loadSkills: "without-reader", model: "gemini-4-argon" } as const;
  const nativeArgs = "SUPERSTACK-NATIVE-ARGUMENT";
  const nativeStackHeader = '[IMPORTANT: User invoked the "superstack" skill; follow its instructions. Full skill below.]';
  const nativeBody = (body: unknown) => {
    const delivered = textByRole(body, "user").join("\n");
    assert.equal(delivered.split(nativeStackDirectory).length - 1, 1, "native skill must resolve the installed directory exactly once");
    assert(delivered.includes(`User: ${nativeArgs}`), "native skill must carry its argument through OMP");
    const start = delivered.indexOf(nativeStackHeader);
    assert(start >= 0, "the current native invocation must retain its native envelope");
    const shipped = delivered.slice(start + nativeStackHeader.length, delivered.indexOf(nativeStackDirectory))
      .trimEnd().replace(/\r?\n---$/, "");
    assert.equal(shipped.trim(), stackBody, "explicit native invocation must deliver the entire skill without a reader");
  };
  const offset = messageTypes.length;
  let tools: string[] = [];
  await runRpc([
    { type: "rpc", command: () => ({ type: "get_available_commands" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "commands" in data && Array.isArray(data.commands));
      const commands: unknown[] = data.commands;
      const stackCommands = commands.flatMap(entry =>
        typeof entry === "object" && entry !== null && "source" in entry && entry.source === "extension" &&
        "name" in entry && typeof entry.name === "string" && /^superstack(?:$|-)/.test(entry.name) ? [{ name: entry.name,
          subcommands: "subcommands" in entry && Array.isArray(entry.subcommands) ? entry.subcommands : [] }] : []);
      assert.deepEqual(stackCommands.map(entry => entry.name), ["superstack"], "exactly one extension command must be discoverable");
      assert(!stackCommands[0]?.subcommands?.length, "Superstack must not register subcommands");
    } },
    stackTurn('What does "/superstack" mean?', false, body => { tools = offeredTools(body); }),
    stackTurn("Explain this with superstack, without edits.", true),
    stackTurn("Explain `superstack` without activating it.", false),
    localTurn("/superstack"),
    stackTurn("SUPERSTACK-REGISTERED-FOLLOWUP", true, body => {
      assert.deepEqual(offeredTools(body), tools, "mode activation must not grant tools");
      assert(!textByRole(body).join("\n").includes("<omp-super-policy>"), "stack must not arm SUPER");
    }),
    localTurn("/superstack off"),
    stackTurn("SUPERSTACK-OFF-FOLLOWUP", false),
    stackTurn("/superstack SUPERSTACK-SLASH-ARGUMENT mentions /eval-integrity", true, body => {
      assert(textByRole(body, "user").some(text => text.includes("SUPERSTACK-SLASH-ARGUMENT")), "slash command must forward its argument");
      assert(!textByRole(body).join("\n").includes("<omp-eval-integrity-pointer>"), "a task mentioning a skill must not run its command");
    }),
    localTurn("/superstack off"),
    localTurn("superstack"),
    stackTurn("SUPERSTACK-BARE-FOLLOWUP", true),
    localTurn("superstack off"),
    stackTurn("superstack off by one SUPERSTACK-EXACT-OFF", true, body => {
      assert(textByRole(body, "user").some(text => text.includes("off by one SUPERSTACK-EXACT-OFF")), "non-control arguments must reach the provider");
    }),
    localTurn("/superstack off"),
    stackTurn(`/skill:superstack ${nativeArgs}`, false, body => {
      nativeBody(body);
      assert.deepEqual(offeredTools(body), tools, "native skill must not grant tools");
    }),
    stackTurn("SUPERSTACK-NATIVE-FOLLOWUP", true, body => {
      const delivered = textByRole(body, "user").join("\n");
      assert(!delivered.includes(nativeStackDirectory), "the earlier native skill envelope must not survive as a stale pointer");
      assert(delivered.includes(nativeArgs), "stripping the old skill envelope must preserve the earlier user argument");
    }),
    localTurn("/skill:superstack off"),
    stackTurn("SUPERSTACK-NATIVE-OFF-FOLLOWUP", false),
    localTurn("/skill:superstack"),
    stackTurn("SUPERSTACK-NATIVE-ON-FOLLOWUP", true),
    { type: "goal", op: "get", status: null },
  ], options);
  assert.equal(messageTypes.slice(offset).filter(type => type === "skill-prompt").length, 1, "only native dispatch should submit a native skill message");
  assert(!messageTypes.slice(offset).some(type => nativeNotices.includes(type)),
    "stack must not inject OMP magic keywords");

  const magicOff = join(root, "superstack-magic-off.yml");
  writeFileSync(magicOff, "magicKeywords:\n  enabled: false\n");
  await runRpc([
    stackTurn("Explain this with superstack, without edits.", false),
    stackTurn("/superstack Explain the same example.", true),
  ], { ...options, flags: [...options.flags, "--config", magicOff] });

  await runRpc([
    stackTurn("superstack SUPERSTACK-DISABLED-BARE", false),
    stackTurn(`/skill:superstack ${nativeArgs}`, false, nativeBody),
    stackTurn("SUPERSTACK-DISABLED-FOLLOWUP", false),
  ], { flags: [...flags, "--super-workflows-disabled"], loadSkills: "without-reader" });

  const alias = join(root, "superkit-link");
  symlinkSync(packageRoot, alias, "dir");
  await runRpc([
    stackTurn(`/skill:superstack ${nativeArgs}`, false, body => {
      const text = textByRole(body, "user").join("\n");
      assert(text.includes(stackBody) && text.includes(`User: ${nativeArgs}`));
    }),
    stackTurn("SUPERSTACK-LINKED-FOLLOWUP", true),
    localTurn("/skill:superstack off"),
    stackTurn("SUPERSTACK-LINKED-OFF", false),
  ], { ...options, extensionPath: alias });

  for (const [file, expected, prompt] of [
    ["SKILL.md", stackBody, `Use the full playbook table to choose a procedure. ${fullStackReadProbe}`],
    ...stackPlaybookReads.map(({ file, task, probe }) => [
      file, readFileSync(join(packageRoot, "skills", "superstack", file), "utf8").trim(), `${task} ${probe}`,
    ] as const),
  ] as const) {
    await runRpc([{
      type: "prompt", message: `/superstack ${prompt}`,
      requests: 2, inspect: ([initial, result], receipts) => {
        assertStackPolicy(initial, true, `${file} before read`);
        assertStackPolicy(result, true, `${file} after read`);
        assert(!textByRole(initial).join("\n").includes(expected), "the bundled body must not be preloaded");
        assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["read", false]]);
        assert(textByRole(result, "tool").some(text => text.includes(expected)),
          `the native read must return the shipped ${file} to the provider`);
      },
    }], { flags, tools: ["read"] });
  }

  const shadowWorkspace = mkdtempSync(join(root, "superstack-shadow-"));
  const shadow = join(shadowWorkspace, ".omp", "skills", "superstack");
  mkdirSync(shadow, { recursive: true });
  const projectBody = "Project-owned Superstack, not the packaged policy.";
  writeFileSync(join(shadow, "SKILL.md"), `---\nname: superstack\ndescription: Local fixture.\n---\n\n${projectBody}\n`);
  const unavailable = (body: unknown) => {
    const delivered = textByRole(body).join("\n");
    assert(delivered.includes("The packaged Superstack skill is not admitted by native OMP"));
    assert(!delivered.includes("Packaged Superstack directory:"));
    assert(!delivered.includes(`- skill://${attackPremise}:`), "shadowed owner must not advertise packaged decision references");
  };
  await runRpc([
    stackTurn("/superstack Choose a playbook.", true, unavailable),
    localTurn("/superstack off"),
    stackTurn("/skill:superstack Inspect the project skill.", false,
      body => assert(textByRole(body, "user").join("\n").includes(projectBody))),
  ], { flags: ["--offline"], tools: ["read"], saved: { cwd: shadowWorkspace, configPath: config } });
  await runRpc([stackTurn("/superstack Choose a playbook.", true, unavailable)],
    { flags: ["--offline", "--no-skills"], tools: ["read"] });
}

function sessionLeaf(data: unknown): string {
  assert(typeof data === "object" && data !== null && "leafId" in data && typeof data.leafId === "string", "saved RPC session must expose a real leaf");
  return data.leafId;
}

async function checkSavedStack(): Promise<void> {
  const cwd = mkdtempSync(join(root, "superstack-saved-"));
  const configPath = join(cwd, "saved.yml");
  writeFileSync(configPath, [
    "goal:", "  enabled: true", "  continuationModes: [interactive]",
    "compaction:", "  enabled: true", "  methodOrder: [soft]", "  keepRecentTokens: 32",
    "memory:", "  backend: off", "",
  ].join("\n"));
  const objective = "SUPERSTACK-INDEPENDENT-PAUSED-GOAL";
  let pausedId = "";
  const sameGoal = (goal: unknown) => {
    assert(typeof goal === "object" && goal !== null && "id" in goal && typeof goal.id === "string" &&
      "objective" in goal && goal.objective === objective, "Superstack must leave the independent goal intact");
    if (pausedId) assert.equal(goal.id, pausedId, "Superstack must not replace the paused goal");
    else pausedId = goal.id;
  };
  let sessionPath = "";
  let beforeOn = "";
  let whileOn = "";
  let afterOff = "";
  let persistedSummary = "";
  const flags = ["--offline", "--skills", "superstack,arena"];
  const filler = "History for a real local compaction. ".repeat(80);
  await runRpc([
    stackTurn(`SUPERSTACK-SAVE-BEFORE-ON\n${filler}`, false),
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => { beforeOn = sessionLeaf(data); } },
    localTurn("/superstack"),
    stackTurn(`SUPERSTACK-SAVE-ON\n${filler}`, true),
    stackTurn("SUPERSTACK-SAVE-ON-FOLLOWUP", true),
    { type: "goal", op: "get", status: null },
    { type: "goal", op: "create", objective, status: "active", inspect: sameGoal },
    { type: "goal", op: "pause", status: "paused", inspect: sameGoal },
    { type: "rpc", command: () => ({ type: "compact", customInstructions: compactFocus }), inspect: (data, bodies) => {
      const summaries = bodies.map(compactionConversation);
      assert(summaries.every(text => text !== undefined), "compaction must not dispatch an ordinary model turn");
      assert(summaries.some(text => text?.includes(compactFocus) && text.includes("SUPERSTACK-SAVE-BEFORE-ON")),
        "compaction must send the older fixture conversation to the summarizer with the requested focus");
      assert(typeof data === "object" && data !== null && "summary" in data && typeof data.summary === "string" &&
        data.summary.includes(compactHistory), "the compact response must incorporate the focused history summary, not an ordinary reply");
      persistedSummary = data.summary;
    } },
    { type: "rpc", command: () => ({ type: "get_state" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "autoCompactionEnabled" in data && data.autoCompactionEnabled === true,
        "restoration must be exercised in a profile with compaction enabled");
      assert("sessionFile" in data && typeof data.sessionFile === "string" && data.sessionFile, "profile must save its session");
      const location = relative(root, data.sessionFile);
      assert(location && !location.startsWith(".."), "session file must stay inside the isolated home/workspace");
      sessionPath = data.sessionFile;
      const rows = readFileSync(sessionPath, "utf8").trimEnd().split("\n").map(line => JSON.parse(line));
      assert.deepEqual(rows.filter(row => row.type === "compaction").map(row => row.summary), [persistedSummary],
        "require exactly one compaction record on disk with the successful summary before reopening OMP");
    } },
  ], { saved: { cwd, configPath }, flags, loadSkills: true });

  // A fresh OMP process must restore the on state from the compacted file.
  const saved = { cwd, configPath, sessionPath };
  await runRpc([
    { type: "goal", op: "get", status: "paused", inspect: sameGoal },
    stackTurn("SUPERSTACK-RESUME-AFTER-COMPACTION", true, body => {
      const delivered = textByRole(body).join("\n");
      assert(delivered.includes(compactHistory), "reopening OMP must replay the persisted compaction summary");
      assert(offeredTools(body).includes("read"), "exercise restored routing with a reader available");
    }),
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => { whileOn = sessionLeaf(data); } },
    stackTurn("/eval-integrity SUPERSTACK-SPECIALIST-ARGUMENT", false, body => {
      const delivered = textByRole(body).join("\n");
      assert.equal(delivered.split("<omp-eval-integrity-pointer>").length - 1, 1, "explicit specialist must retain its existing pointer once");
      assert(delivered.includes(join(packageRoot, "skills", "eval-integrity", "SKILL.md")));
      assert(textByRole(body, "user").some(text => text.includes("SUPERSTACK-SPECIALIST-ARGUMENT")));
    }),
    stackTurn("SUPERSTACK-AFTER-SPECIALIST", true),
    localTurn("/superstack off"),
    stackTurn("SUPERSTACK-SAVE-OFF", false),
    { type: "goal", op: "get", status: "paused", inspect: sameGoal },
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => { afterOff = sessionLeaf(data); } },
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: beforeOn }) },
    stackTurn("SUPERSTACK-BRANCH-BEFORE-ON", false),
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: whileOn }), pushArena: true },
    stackTurn("SUPERSTACK-BRANCH-WHILE-ON", true),
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: afterOff }), pushArena: false },
    stackTurn("SUPERSTACK-BRANCH-AFTER-OFF", false),
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: whileOn }) },
    stackTurn("SUPERSTACK-BEFORE-NEW-SESSION", true),
    { type: "rpc", command: () => ({ type: "new_session" }), inspect: data => {
      assert.deepEqual(data, { cancelled: false }, "OMP must open a distinct new session");
    } },
    stackTurn("SUPERSTACK-IN-NEW-SESSION", false),
    { type: "goal", op: "get", status: null },
    { type: "rpc", command: () => ({ type: "switch_session", sessionPath }) },
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: afterOff }) },
    stackTurn("SUPERSTACK-RESTORED-OFF", false),
    { type: "goal", op: "get", status: "paused", inspect: sameGoal },
  ], { saved, flags, loadSkills: true });

  await runRpc([
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: whileOn }) },
    stackTurn("SUPERSTACK-SAVED-ON-BUT-DISABLED", false),
    { type: "goal", op: "get", status: "paused", inspect: sameGoal },
  ], { saved, flags: [...flags, "--super-workflows-disabled"], loadSkills: true });
}

async function checkStackStartupPicker(expected: boolean, saved: SavedProfile, flags: readonly string[]): Promise<void> {
  const { cwd, configPath, sessionPath } = saved;
  const observed = Promise.withResolvers<void>();
  const decoder = new TextDecoder();
  let output = "";
  let typed = false;
  const terminal = new Bun.Terminal({
    cols: 120, rows: 32,
    data(term, bytes) {
      output += decoder.decode(bytes, { stream: true });
      const screen = Bun.stripANSI(output);
      if (!typed && screen.includes("╰─") && screen.includes(defaultProbeModel)) {
        typed = true;
        term.write("/skill:");
      }
      if (typed && /skill:superstack +Explicit Superstack mode/.test(screen)) observed.resolve();
    },
  });
  const offset = requests.length;
  const child = Bun.spawn([
    "omp", "--no-extensions", "-e", packageRoot, "-e", providerExtension,
    "--model", `omp-super-probe/${defaultProbeModel}`, "--cwd", cwd, "--config", configPath,
    "--no-rules", "--no-title", "--no-lsp", "--no-prewalk", "--prepaint", "off",
    ...(sessionPath ? ["--session", sessionPath] : ["--no-session"]), ...flags,
  ], { cwd, terminal, env: { ...hostEnv, TERM: "xterm-256color" } });
  const screen = () => Bun.stripANSI(output).slice(-2200);
  const timer = setTimeout(() => observed.reject(new Error(`No startup skill picker:\n${screen()}`)), 6000);
  try {
    await Promise.race([observed.promise, child.exited.then(code => {
      throw new Error(`TUI exited (${code}) before showing its startup picker:\n${screen()}`);
    })]);
    assert.equal(/skill:arena +Run and cross-judge/.test(screen()), expected,
      `Initial TUI picker must reflect Superstack ${expected ? "opt-in" : "opt-out"}:\n${screen()}`);
    assert.equal(requests.length, offset, "autocomplete must not submit a model request");
  } finally {
    clearTimeout(timer);
    child.kill();
    await child.exited;
    terminal.close();
  }
}

async function checkStackStartupDefault(): Promise<void> {
  const cwd = mkdtempSync(join(root, "superstack-default-"));
  const project = join(cwd, ".omp");
  const overlay = join(root, "superstack-overlay.yml");
  const userConfig = join(agentDir, "config.yml");
  const on = "superstack:\n  defaultEnabled: true\n";
  const off = "superstack:\n  defaultEnabled: false\n";
  const flags = ["--offline", "--skills", "superstack,arena"];
  mkdirSync(project);
  writeFileSync(join(project, "config.yml"), on);
  writeFileSync(overlay, readFileSync(config, "utf8") + on);
  const saved = { cwd, configPath: overlay };
  const pickerConfig = "startup:\n  setupWizard: false\n  quiet: true\ncomposer:\n  predictions: false\n";
  writeFileSync(userConfig, pickerConfig);
  await runRpc([stackTurn("Project and overlay settings cannot enable routing.", false)], { saved, flags, loadSkills: true });
  await checkStackStartupPicker(false, saved, flags);

  let stoppedPath = "";
  const savedChoice = (remember: (path: string) => void, expected: readonly boolean[]): ControlProbe => ({
    type: "rpc", command: () => ({ type: "get_state" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "sessionFile" in data && typeof data.sessionFile === "string");
      const location = relative(root, data.sessionFile);
      assert(location && !location.startsWith(".."), "session file must stay in the isolated home");
      const choices = readFileSync(data.sessionFile, "utf8").trimEnd().split("\n").flatMap(line => {
        const row: unknown = JSON.parse(line);
        return typeof row === "object" && row !== null && "customType" in row && row.customType === "omp-superstack:state" &&
          "data" in row && typeof row.data === "boolean" ? [row.data] : [];
      });
      assert.deepEqual(choices, expected);
      remember(data.sessionFile);
    },
  });
  await runRpc([
    localTurn("/superstack off"), localTurn("/superstack off"),
    savedChoice(path => { stoppedPath = path; }, [false]),
  ], { saved, flags, loadSkills: true });

  writeFileSync(join(project, "config.yml"), off);
  writeFileSync(overlay, readFileSync(config, "utf8") + off);
  writeFileSync(userConfig, pickerConfig + on);
  let pathAfterOn = "";
  try {
    await checkStackStartupPicker(true, saved, flags);
    await checkStackStartupPicker(false, { ...saved, sessionPath: stoppedPath }, flags);
    await checkStackStartupPicker(false, saved, [...flags, "--super-workflows-disabled"]);
    let pathAfterOff = "";
    await runRpc([
      { type: "rpc", command: () => ({ type: "get_available_commands" }), inspect: data => {
        assert(typeof data === "object" && data !== null && "commands" in data && Array.isArray(data.commands));
        assert(data.commands.some((entry: unknown) =>
          typeof entry === "object" && entry !== null && "name" in entry && entry.name === "skill:arena"),
        "user opt-in must unlock the native catalog before the first prompt");
      } },
      stackTurn("User default wins even when the project and overlay say false.", true,
        body => assert(!textByRole(body).join("\n").includes("<omp-super-policy>"), "startup must not arm SUPER")),
      { type: "goal", op: "get", status: null },
      savedChoice(() => {}, []),
      localTurn("/superstack off"), localTurn("/superstack off"),
      stackTurn("Explicit opt-out takes effect now.", false),
      savedChoice(path => { pathAfterOff = path; }, [false]),
    ], { saved, flags, loadSkills: true, forbidDialogs: true });
    for (const sessionPath of [stoppedPath, pathAfterOff]) {
      await runRpc([stackTurn("Saved opt-out beats user default after reopening.", false)],
        { saved: { ...saved, sessionPath }, flags, loadSkills: true });
    }
    await runRpc([stackTurn("The workflow-disable flag beats user default.", false)],
      { saved, flags: [...flags, "--super-workflows-disabled"], loadSkills: true });
    await runRpc([
      localTurn("/superstack"), localTurn("/superstack"),
      savedChoice(path => { pathAfterOn = path; }, [true]),
    ], { saved, flags, loadSkills: true });
    await checkStackChild(true);

    for (const mode of ["text", "json"]) {
      const offset = requests.length;
      const child = Bun.spawn([
        "omp", "--print", "--mode", mode, "--offline", "--no-extensions", "-e", packageRoot, "-e", providerExtension,
        "--model", `omp-super-probe/${defaultProbeModel}`, "--config", overlay, "--cwd", cwd,
        "--no-session", "--no-title", "--no-lsp", "--tools", "read", "--skills", "superstack",
        "Use the configured startup policy for this first prompt.",
      ], { cwd, env: hostEnv, stdin: "ignore", stdout: "ignore", stderr: "pipe" });
      const [stderr, code] = await Promise.all([new Response(child.stderr).text(), child.exited]);
      assert.equal(code, 0, stderr);
      assert.equal(requests.length - offset, 1);
      assertStackPolicy(requests[offset], true, `${mode} startup`);
    }
  } finally {
    writeFileSync(userConfig, pickerConfig);
  }
  await runRpc([stackTurn("Saved opt-in beats the absent user default after reopening.", true)],
    { saved: { ...saved, sessionPath: pathAfterOn }, flags, loadSkills: true });
  await checkStackStartupPicker(true, { ...saved, sessionPath: pathAfterOn }, flags);
  rmSync(userConfig);
  const userYaml = join(agentDir, "config.yaml");
  writeFileSync(userYaml, on);
  try {
    await runRpc([stackTurn("The alternate user config filename can opt in.", true)], { saved, flags, loadSkills: true });
  } finally {
    rmSync(userYaml);
  }
}

async function checkStackChild(useStartupDefault = false): Promise<void> {
  const configPath = join(root, "superstack-child.yml");
  writeFileSync(configPath, [
    "async:", "  enabled: false",
    "task:", "  batch: true", "  isolation:", "    enabled: false", "  completionProbe: false",
    "  speculativeLaunch: false", "  prewalk: false", "  enableLsp: false", "  maxRecursionDepth: 1",
    "  agentPrewalk: {}", "  agentAdvisor: {}", "  agentModelOverrides:",
    `    scout: omp-super-probe/${defaultProbeModel}`, `    moonshot-task: omp-super-probe/${defaultProbeModel}`,
    "compaction:", "  enabled: false", "memory:", "  backend: off", "",
  ].join("\n"));
  for (const message of [childTrigger, moonshotWorkerTrigger]) {
    const readsSkill = message === moonshotWorkerTrigger;
    await runRpc([
      ...(useStartupDefault ? [] : [localTurn("/superstack")]),
      { type: "prompt", message, requests: readsSkill ? 5 : 4, inspect: bodies => {
        const [title] = bodies.filter(isChildTitleRequest);
        const turns = bodies.filter(body => !isChildTitleRequest(body));
        assert.equal(turns.length, readsSkill ? 4 : 3, "the native delegation-title request is not a child or parent turn");
        assertStackPolicy(title, false, "delegation title");
        const [parent, child] = turns;
        const result = turns.at(-1);
        assertStackPolicy(parent, true, "parent before child");
        assert(offeredTools(parent).includes("task"), "native task tool must actually be available for the child probe");
        assert(textByRole(child, "user").some(text => text.includes(childAssignment)), "a real child must receive the assignment");
        assertStackPolicy(child, false, "native child");
        if (readsSkill) {
          const worker = textByRole(child).join("\n");
          assert(worker.includes("# Moonshot Engineering worker") && worker.includes("Implicit invariant audit"),
            "the native worker must receive its new mode-specific instructions");
          assert(textByRole(turns[2], "tool").some(text => text.includes("### Mode 4: Implicit invariant audit")),
            "the worker must be able to read the shipped Moonshot Engineering skill");
        }
        const resultText = textByRole(result, "tool").join("\n");
        assert(resultText.includes(childDone), `native child result missing from ${message}: ${resultText.slice(-900)}`);
        assertStackPolicy(result, true, "parent after child");
      } },
    ], { flags: ["--offline", "--no-ui", "--config", configPath], tools: ["task", "read"] });
  }
}

async function checkSuperstackSkillGate(): Promise<void> {
  symlinkSync(join(packageRoot, "skills/arena/SKILL.md"), join(root, "arena-file-alias"));
  writeFileSync(join(root, "public-only.txt"), "INDEPENDENT-READ-SENTINEL");
  const retired = ["benchmark-checklist", "typescript-best-practices",
    ...readdirSync(join(packageRoot, "skills", principleRoot)).map(file => "principle-" + file.replace(/\.md$/, ""))];
  const catalog = (open: boolean): ControlProbe => ({
    type: "rpc", command: () => ({ type: "get_available_commands" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "commands" in data && Array.isArray(data.commands));
      const names = new Set(data.commands.map((command: { name: string }) => command.name));
      for (const name of retired) assert(!names.has(`skill:${name}`), `retired skill: ${name}`);
      for (const name of stackSkillNames) assert.equal(names.has(`skill:${name}`), open, `catalog: ${name}`);
      for (const name of ["refactor", "unslop"]) assert.equal(names.has(name), open, `short command: ${name}`);
      for (const name of ["superstack", "skill:superstack", "skill:moonshot", "skill:browser"]) assert(names.has(name), name);
    },
  });
  const read = (path: string, n: number, open: boolean, requests: number, keyword = false, body = "# Arena", denial = "requires Superstack"): ControlProbe => ({
    type: "prompt", message: `Probe the read${keyword ? " using superstack" : ""} without performing any skill actions. STACK-SKILL-${path}-${n}`,
    requests, inspect: (bodies, receipts) => {
      assert.equal(bodies.length, 2);
      const output = textByRole(bodies[1], "tool").at(-1) ?? "";
      assert.deepEqual(receipts.map(r => [r.toolName, r.isError]), [["read", !open]], `${path}: ${output.slice(0, 500)}`);
      if (open) assert(output.includes(body), "the native reader must deliver the admitted content");
      else assert(output.includes(denial) && !output.includes(body), `denied ${path} read: ${output.slice(0, 250)}`);
    },
  });
  await runRpc([
    catalog(false),
    localTurn("/skill:arena Inspect only."),
    localTurn("/refactor Inspect only."),
    stackTurn("Refactor the parser without changing its behavior.", false, body => {
      assert(!textByRole(body).join("\n").includes("<omp-refactor-pointer>"), "ordinary language must not select a gated skill");
    }),
    read("URI", 1, false, 3),
    read("FILE", 2, false, 5),
    read("LINK", 3, false, 7),
    localTurn("/superstack"),
    catalog(true),
    stackTurn("/skill:arena Review the isolated fixture.", false, body => {
      assert(textByRole(body, "user").some(text => text.includes("# Arena")), "the native skill works after enabling Superstack");
    }),
    read("URI", 4, true, 10),
    localTurn("/superstack off"),
    catalog(false),
    localTurn("/skill:arena Inspect only."),
    read("URI", 5, false, 12),
    read("URI", 6, true, 14, true),
    catalog(false),
    localTurn("/superstack"),
    { type: "rpc", command: () => ({ type: "new_session" }) },
    catalog(false),
    stackTurn("/skill:superstack Compare the evidence without edits.", false),
    catalog(true),
  ], { flags: ["--offline"], loadSkills: true });
  const premise = readFileSync(join(packageRoot, "skills", attackPremise), "utf8").trim();
  await runRpc([
    read("PRINCIPLE-URI", 31, false, 2, false, premise),
    read("PRINCIPLE-FILE", 32, false, 4, false, premise),
    read("PRINCIPLE-URI", 33, true, 6, true, premise),
    read("PRINCIPLE-URI", 34, false, 8, false, premise),
    localTurn("/superstack"),
    read("PRINCIPLE-FILE", 35, true, 10, false, premise),
  ], { flags: ["--offline", "--skills", "superstack"], tools: ["read"] });
  await runRpc([
    localTurn("/superstack"),
    read("PRINCIPLE-FILE", 36, false, 2, false, premise, "not admitted"),
  ], { flags: ["--offline", "--skills", "arena"], tools: ["read"] });
  const blockedForms = ["BATCH-LOCAL", "BATCH-URI", "AT", "COLON", "FILEURL"];
  await runRpc([
    ...blockedForms.map((form, i) => read(form, i + 20, false, 2 * (i + 1))),
    read("PUBLIC", 25, true, 12, false, "INDEPENDENT-READ-SENTINEL"),
    {
      type: "prompt", message: `Use superstack to evaluate this request. ${stackAbortProbe}`, abort: true,
      inspect: ([body]) => assertStackPolicy(body, true, "keyword grant admitted before abort"),
    },
    catalog(false),
    read("URI", 26, false, 15),
    read("HELP", 27, true, 17, false, "Spawns a background subagent"),
    read("BATCH-HELP", 28, false, 19),
  ], { flags: ["--offline"], loadSkills: true });

  const cwd = mkdtempSync(join(root, "independent-command-"));
  const unrelated = join(cwd, "unrelated.ts");
  writeFileSync(unrelated, `import { InternalUrlRouter } from "@oh-my-pi/pi-coding-agent/internal-urls";
    export default pi => {
      pi.registerCommand("refactor", {
        description: "Unrelated fixture command",
        handler(_args, ctx) { ctx.ui.notify("UNRELATED-REFACTOR-HANDLED", "info"); }
      });
      pi.registerCommand("completion-probe", {
        description: "Inspect native skill URI completions",
        async handler(_args, ctx) {
          const names = (await InternalUrlRouter.instance().complete("skill", "")).map(x => x.value);
          ctx.ui.notify("COMPLETION-ARENA=" + names.includes("arena") + ";BROWSER=" + names.includes("browser"), "info");
        }
      });
    };`);
  const browser = join(cwd, ".omp", "skills", "browser");
  mkdirSync(join(browser, "arena"), { recursive: true });
  writeFileSync(join(browser, "SKILL.md"), "---\nname: browser\ndescription: Independent fixture\n---\nFixture");
  writeFileSync(join(browser, "arena", "visible.txt"), "INDEPENDENT-NESTED-MEMBER");
  await runRpc([
    { type: "prompt", message: "/refactor Inspect only.", local: true, notice: "UNRELATED-REFACTOR-HANDLED" },
    read("NAMESPACE", 27, true, 2, false, "INDEPENDENT-NESTED-MEMBER"),
    {
      type: "prompt", message: "Read a genuinely missing skill. STACK-SKILL-UNKNOWN-28", requests: 4,
      inspect: (_bodies, receipts) => assert.deepEqual(receipts.map(r => [r.toolName, r.isError]), [["read", true]]),
    },
    { type: "prompt", message: "/completion-probe", local: true, notice: "COMPLETION-ARENA=false;BROWSER=true" },
    localTurn("/superstack"),
    { type: "prompt", message: "/completion-probe", local: true, notice: "COMPLETION-ARENA=true;BROWSER=true" },
  ], { flags: ["--offline", "-e", unrelated], loadSkills: true, saved: { cwd, configPath: config } });
  await runRpc([read("SUFFIX", 29, false, 2)], {
    flags: ["--offline"], loadSkills: true, saved: { cwd: packageRoot, configPath: config },
  });

  const saved = { cwd, configPath: config };
  const flags = ["--offline", "--session-dir", cwd];
  let sessionPath = "";
  await runRpc([
    localTurn("/superstack"),
    stackTurn("/refactor Inspect the fixture without changing it.", false, body => {
      assert(textByRole(body).join("\n").includes("Follow the full procedure below"), "a readerless turn must deliver the full skill");
    }),
    localTurn("/superstack off"),
    { type: "rpc", command: () => ({ type: "get_state" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "sessionFile" in data && typeof data.sessionFile === "string");
      assert(!relative(cwd, data.sessionFile).startsWith(".."));
      sessionPath = data.sessionFile;
    } },
  ], { flags, saved, loadSkills: "without-reader" });
  const journal = readFileSync(sessionPath, "utf8");
  assert(journal.includes('"customType":"omp-super:directive"') && journal.includes("<omp-refactor-pointer>"));
  writeFileSync(sessionPath, journal.replaceAll('"customType":"omp-super:directive"', '"customType":"historical-extension-instruction"'));
  await runRpc([stackTurn("Answer this unrelated question without tools.", false, body => {
    const delivered = textByRole(body).join("\n");
    assert(!delivered.includes("<omp-refactor-pointer>") && !delivered.includes("Follow the full procedure below"),
      "a closed skill's historical directive must not reach the provider");
  })], { flags, saved: { ...saved, sessionPath }, loadSkills: "without-reader" });
}

function shippedDecisionBody(resource: string): string {
  return readFileSync(join(packageRoot, "skills", resource), "utf8").trim();
}

function assertBodyCopies(texts: readonly string[], shipped: string, copies: number, label: string): void {
  assert.equal(texts.reduce((total, text) => total + text.split(shipped).length - 1, 0), copies, label);
}

async function checkPreEdit(): Promise<void> {
  const policy = shippedDecisionBody(preEditResource);
  const testPolicy = shippedDecisionBody(`${principleRoot}/test-behavior-not-implementation.md`);
  const editBodies = [
    ["pre-edit", policy],
    ["smallest complete change", shippedDecisionBody(`${principleRoot}/prefer-smallest-complete-change.md`)],
    ["real consumer verification", shippedDecisionBody(`${principleRoot}/verify-at-real-consumer.md`)],
  ] as const;
  const assertEarlyEdit = (body: unknown, label: string) => {
    const texts = textByRole(body);
    for (const [name, shipped] of editBodies) assertBodyCopies(texts, shipped, 1, `${label}: full ${name} body once`);
  };
  const assertNoEditBodies = (body: unknown, label: string) => {
    const texts = textByRole(body);
    for (const [name, shipped] of editBodies) assertBodyCopies(texts, shipped, 0, `${label}: no ${name} body`);
    assertBodyCopies(texts, testPolicy, 0, `${label}: no test-edit body`);
  };
  const assertStartup = (body: unknown) => {
    const system = textByRole(body, "system", "developer").join("\n");
    const catalog = /<skills>\s*([\s\S]*?)<\/skills>/.exec(system);
    assert(!catalog?.[1].trim(), "bundled skills must not be advertised in the startup catalog");
  };
  const assertNativePreEdit = (body: unknown, receipts: readonly ToolReceipt[]) => {
    assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["read", false]]);
    assertBodyCopies(textByRole(body, "tool"), policy, 1, "the native read must deliver the full hidden procedure");
    assertBodyCopies(textByRole(body), policy, 1, "the matching read must replace, not duplicate, automatic delivery");
  };
  await runRpc([
    { type: "rpc", command: () => ({ type: "get_available_commands" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "commands" in data && Array.isArray(data.commands));
      const names = new Set(data.commands.map((command: { name: string }) => command.name));
      for (const resource of decisionPrinciples) {
        const slug = resource.slice(principleRoot.length + 1, -3);
        assert(!names.has(`skill:principle-${slug}`) && !names.has(`skill:${slug}`), `reference has no command: ${slug}`);
      }
    } },
    stackTurn("What is 2 + 2?", false, body => {
      assertStartup(body);
      assertNoEditBodies(body, "OFF question");
    }),
    localTurn("/superstack"),
    {
      type: "prompt", message: `중복 등록 때문에 요청이 두 번 전송되는 버그를 고쳐줘. ${preEditReadProbe}`,
      requests: 3, inspect: ([initial, result], receipts) => {
        assertStackPolicy(initial, true, "implementation before pre-edit read");
        assertStartup(initial);
        assertEarlyEdit(initial, "first implementation request");
        assertNativePreEdit(result, receipts);
      },
    },
  ], { flags: ["--offline"], loadSkills: true });

  const flags = ["--offline", "--skills", "superstack"];
  await runRpc([
    localTurn("/superstack"),
    ...([
      ["캐시 기능을 구현해라.", false],
      ["검색 캐시를 만들어줘.", false],
      ["코드를 바꿔줘.", false],
      ["회귀 테스트를 작성해줘.", true],
      ["회귀 테스트를 만들어줘.", true],
      ["Would you implement the cache?", false],
      ["Could you create a parser?", false],
      ["Would you mind writing a regression test?", true],
      ["Can you write a parser?", false],
      ["Please write a Redis client.", false],
      ["Please write an adapter.", false],
      ["캐시 구현 부탁드립니다", false],
      ["로그인 붙일 수 있어?", false],
      ["캐시 기능 추가 좀 해줘", false],
      ["캐시 지원을 넣어줄 수 있어?", false],
      ["Tell me how to add tests, then add them.", true],
      ["테스트를 어떻게 추가할지 알려주고 실제로도 추가해줘", true],
      ["Can you code the login flow?", false],
      ["테스트를 짜줘.", true],
      ["Create a design for login and implement it.", false],
      ["Create a plan to add a cache and implement it.", false],
      ["캐시를 설계해 주고 바로 구현도 해줘.", false],
      ["Draft a plan for the cache, then build it.", false],
    ] as const).map(([prompt, test]) => stackTurn(prompt, true, body => {
      assertEarlyEdit(body, prompt);
      assertBodyCopies(textByRole(body), testPolicy, test ? 1 : 0, `${prompt}: test procedure follows the actual deliverable`);
    })),
    ...[
      "캐시 설계안만 만들어줘.",
      "회귀 테스트 계획을 작성해줘.",
      "구현 방법만 알려줘.",
      "Please build a migration plan.",
      "Could you create a design proposal for the cache?",
      "Would you mind writing a test plan?",
      "Create a plan to add a cache and update its tests.",
      "어떻게 구현해 줘야 할지 설계만 해줘.",
      "어떻게 수정해?",
      "어떻게 수정해",
      "Please write release notes for the code.",
      "Write a Markdown guide for the parser.",
      "Write an explanation of the code.",
      "Tell me how to add tests.",
      "Fix the parser. Please do not edit any files.",
      "Add regression tests. Please do not edit any files.",
      "설계만 해줘. 테스트를 어떻게 추가할지도 설명해줘.",
      "테스트 추가 방법만 알려줘",
      "테스트를 추가하지 말고 구조만 설명해줘",
      "Could you explain how to add tests and verify behavior?",
      "Please outline a plan to add tests; no changes.",
      "Design only. Show how you would verify behavior through the CLI.",
      "Design only: how should we add tests?",
      "Plan how to add tests and verify behavior.",
    ].map(prompt => stackTurn(prompt, true, body => assertNoEditBodies(body, prompt))),
    stackTurn("Plan how to add a cache; then run the acceptance tests.", true, body => {
      for (const [name, shipped] of editBodies) assertBodyCopies(textByRole(body), shipped, name === "real consumer verification" ? 1 : 0, name);
      assertBodyCopies(textByRole(body), testPolicy, 0, "running tests does not ask for a test change");
    }),
  ], { flags, tools: ["read"] });

  const approvalCwd = mkdtempSync(join(root, "pre-edit-approval-"));
  let beforeProposal = "";
  let afterProposal = "";
  await runRpc([
    localTurn("/superstack"),
    stackTurn("중복 등록의 원인을 설명해. 파일은 수정하지 마.", true, body => {
      assertNoEditBodies(body, "read-only investigation");
    }),
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => { beforeProposal = sessionLeaf(data); } },
    stackTurn(`수정안을 제안만 해줘. 아직 구현하지 마. ${preEditProposalProbe}`, true, body => {
      assertNoEditBodies(body, "proposal only, no implementation");
    }),
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => { afterProposal = sessionLeaf(data); } },
    stackTurn("수정해", true, body => {
      assert.equal(textByRole(body, "user").at(-1), "수정해", "exercise the actual terse approval without a test suffix");
      assert(textByRole(body, "assistant").includes(implementationProposal), "the approval must follow the implementation proposal");
      assertEarlyEdit(body, "terse approval of the implementation proposal");
    }),
    stackTurn("등록 경로만 수정하고 나머지는 그대로 둬.", true, body => {
      assertEarlyEdit(body, "narrower implementation still receives its own edit principles");
      assertBodyCopies(textByRole(body), testPolicy, 0, "a scope correction must not pull in unrelated test guidance");
    }),
    stackTurn("구현하지 말고 원인만 설명해.", true, body => {
      assertNoEditBodies(body, "scope correction replaces the earlier approval");
    }),
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: afterProposal }) },
    stackTurn("진행해", true, body => {
      assert(textByRole(body, "assistant").includes(implementationProposal), "this branch must contain the implementation proposal");
      assertEarlyEdit(body, "proceeding with the recommendation on this branch");
    }),
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: beforeProposal }) },
    stackTurn("진행해", true, body => {
      assert(!textByRole(body, "assistant").includes(implementationProposal), "the branch must not contain the implementation proposal");
      assertNoEditBodies(body, "the other branch's proposal cannot ground this approval");
    }),
    localTurn("/superstack off"),
    stackTurn("중복 등록 때문에 요청이 두 번 전송되는 버그를 고쳐줘.", false, body => {
      assertNoEditBodies(body, "implementation after disabling Superstack");
    }),
    localTurn("/superstack"),
    {
      type: "prompt", message: `Inspect the admitted pre-edit reference without editing. ${preEditReadProbe}`,
      requests: 10, inspect: ([initial, result], receipts) => {
        assertNoEditBodies(initial, "read-only inspection before a native read");
        assertNativePreEdit(result, receipts);
      },
    },
  ], { flags, tools: ["read"], saved: { cwd: approvalCwd, configPath: config } });

  const cwd = mkdtempSync(join(root, "pre-edit-write-only-"));
  await runRpc([
    localTurn("/superstack"),
    {
      type: "prompt", message: `Draft a cache design and save it as DESIGN.md. Do not edit code. ${designDocumentProbe}`,
      requests: 2, inspect: ([initial, result], receipts) => {
        assertNoEditBodies(initial, "design document before write");
        assertNoEditBodies(result, "design document after write");
        assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["write", false]]);
        assert.equal(readFileSync(join(cwd, "DESIGN.md"), "utf8"), "# Cache design\n");
      },
    },
    {
      type: "prompt", message: `Stop the named running job. ${processStopProbe}`,
      requests: 4, inspect: ([initial, result], receipts) => {
        assertNoEditBodies(initial, "process stop before write");
        assertNoEditBodies(result, "process stop after write");
        assert.equal(receipts.length, 1);
        const nativeResult = JSON.stringify(receipts[0].result);
        assert.match(nativeResult, /(?:not found|no (?:such |matching |live )?job|unknown (?:job|run|process)|not running|not a valid|unsupported|invalid)/i,
          "the nonexistent owned job fixture must reach the native control handler, not the editor guard");
      },
    },
  ], { flags, tools: ["read", "write"], saved: { cwd, configPath: config } });
  preEditWriteTarget = join(cwd, preEditFile);
  try {
    const independentProcedure = readFileSync(join(packageRoot, "skills/programming/references/pre-edit.md"), "utf8").trim();
    const ordinaryFlags = ["--offline", "--skills", "superstack,programming"];
    for (const withReader of [false, true]) {
      await runRpc([{
        type: "prompt",
        message: `Edit the local fixture without enabling a mode. ${withReader ? preEditMixedProbe : preEditWriteProbe}`,
        requests: withReader ? 4 : 3,
        inspect: (bodies, receipts) => {
          assertStackPolicy(bodies.at(-1), false, "ordinary pre-edit");
          if (withReader) assert(textByRole(bodies[0]).join("\n").includes(ordinaryPreEditPath));
          assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]),
            [...(withReader ? [["read", true]] : []), ["write", true], ["write", false]]);
          const blocked = textByRole(bodies.at(-1), "tool").join("\n");
          assert(blocked.includes(independentProcedure) && !blocked.includes(policy), "only the independent pre-edit guidance is delivered");
        },
      }], { flags: ordinaryFlags, tools: withReader ? ["read", "write"] : ["write"], saved: { cwd, configPath: config } });
      assert.equal(readFileSync(preEditWriteTarget, "utf8"), "after the procedure");
      rmSync(preEditWriteTarget);
    }
    await runRpc([{
      type: "prompt", message: `Read the independent procedure, then edit the local fixture. ${preEditPreparedProbe}`,
      requests: 3,
      inspect: (_bodies, receipts) => assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]),
        [["read", false], ["write", false]], "the independent native read should satisfy the ordinary edit gate"),
    }], { flags: ordinaryFlags, tools: ["read", "write"], saved: { cwd, configPath: config } });
    assert.equal(readFileSync(preEditWriteTarget, "utf8"), "after independent read");
    rmSync(preEditWriteTarget);
    await runRpc([{
      type: "prompt", message: `Edit the local fixture with Superstack off. ${preEditAttemptProbe}`,
      requests: 2, inspect: (bodies, receipts) => {
        assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["write", true]]);
        assert(!textByRole(bodies[1], "tool").some(text => text.includes(policy)), "OFF must not deliver the gated pre-edit reference");
        assert(!existsSync(join(cwd, preEditFile)), "gating a skill must not weaken the write-only pre-edit check");
      },
    }], { flags, tools: ["write"], saved: { cwd, configPath: config } });
    for (const native of [false, true]) {
      await runRpc([
        localTurn("/superstack"),
        ...(!native ? [stackTurn("What is 2 + 2?", true, body => assertNoEditBodies(body, "readerless active question"))] : []),
        {
          type: "prompt", message: `${native ? "/skill:superstack " : ""}Fix the duplicate registration bug in the local source. ${preEditEarlyProbe}`,
          requests: native ? 2 : 3, inspect: ([initial, result], receipts) => {
            assert(offeredTools(initial).includes("write") && !offeredTools(initial).includes("read"));
            if (native) assert(textByRole(initial, "user").some(text => text.includes(stackBody)), "native invocation must deliver the parent skill");
            assertEarlyEdit(initial, "readerless source edit before its first write");
            assertEarlyEdit(result, "readerless source edit after its first write");
            assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]),
              [["write", false]], "early delivery allows the first direct edit without a redundant rejection");
          },
        },
      ], { flags, tools: ["write"], saved: { cwd, configPath: config } });
      const source = join(cwd, preEditSourceFile);
      assert.equal(readFileSync(source, "utf8"), "export const registered = true;\n");
      rmSync(source);
    }

    for (const [probe, name, file, tools] of [
      [preEditLateProbe, "write", preEditTestFile, ["read", "write"]],
      [preEditSnapshotProbe, "write", preEditSnapshotFile, ["write"]],
      [preEditEvalProbe, "eval", preEditTestFile, ["eval", "write"]],
    ] as const) {
      preEditWriteTarget = join(cwd, file);
      await runRpc([localTurn("/superstack"), {
        type: "prompt", message: `Please handle the next registration step. ${probe}`,
        requests: 3, inspect: ([initial, blocked, resumed], receipts) => {
          assertNoEditBodies(initial, "ambiguous request before the test edit is known");
          assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [[name, true], [name, false]],
            "the first test edit is stopped without a mutation, then the fresh edit succeeds");
          for (const shipped of [policy, testPolicy]) {
            assertBodyCopies(textByRole(blocked, "tool"), shipped, 1, "the blocked edit returns the full applicable procedure");
            assertBodyCopies(textByRole(blocked), shipped, 1, "the delivered procedure must not be duplicated");
            assertBodyCopies(textByRole(resumed), shipped, 1, "the retry must not return the same procedure again");
          }
        },
      }], { flags, tools, saved: { cwd, configPath: config } });
      assert.equal(readFileSync(preEditWriteTarget, "utf8"), preEditAttempts[1].content);
      rmSync(preEditWriteTarget);
    }
    for (const active of [false, true]) {
      await runRpc([...(active ? [localTurn("/superstack")] : []), {
        type: "prompt", message: `Handle the parser follow-up. ${nativeShellProbe}`,
        requests: 3, inspect: ([initial, result], receipts) => {
          assertStackPolicy(initial, active, "shell remains native");
          assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["bash", false], ["bash", false]]);
          assert(textByRole(result, "tool").some(text => text.includes("sorted")), "the read-only comparison must run");
        },
      }], { flags: ordinaryFlags, tools: ["bash"], saved: { cwd, configPath: config } });
      const shellOutput = join(cwd, preEditTestFile);
      assert.equal(readFileSync(shellOutput, "utf8"), "shell output");
      rmSync(shellOutput);
    }
  } finally {
    preEditWriteTarget = undefined;
  }

  await runRpc([stackTurn("Fix the duplicate registration.", false, body => {
    const delivered = textByRole(body).join("\n");
    assertNoEditBodies(body, "implementation with native skills disabled");
    assert(!delivered.includes("<omp-decision-skills>"), "disabled skills must suppress decision routes");
  })], { flags: ["--offline", "--no-skills"], tools: ["write"] });
}

async function checkSuperstack(): Promise<void> {
  await checkPreEdit();
  await checkSuperstackSkillGate();
  await checkStackTransport();
  await checkSavedStack();
  await checkStackChild();
  await checkStackStartupDefault();
  await checkDecisionSkills();
  await checkMoonshot();
  await checkStandaloneWorkflows();
}

async function checkMoonshot(): Promise<void> {
  const shipped = readFileSync(join(packageRoot, "skills", "moonshot", "SKILL.md"), "utf8")
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
  const prompt = `Reduce latency tenfold on the same workload; find the method and verify the result. ${moonshotReadProbe}`;
  const flags = ["--offline", "--skills", "moonshot"];
  const noMoonshot = (body: unknown) =>
    assert(!textByRole(body, "system", "developer").join("\n").includes("# Automatic Moonshot"));
  await runRpc([stackTurn("/superstack Reduce latency tenfold and verify it.", true, noMoonshot)],
    { flags: ["--offline", "--skills", "superstack"], tools: ["read"] });
  const benchmark = readFileSync(join(packageRoot, "skills/debugging/references/methodology/benchmark-checklist.md"), "utf8").trim();
  await runRpc([{
    type: "prompt", message: `/skill:moonshot Establish a comparable performance baseline. ${moonshotBenchmarkProbe}`,
    requests: 2, inspect: ([initial, result], receipts) => {
      assertStackPolicy(initial, false, "explicit standalone Moonshot benchmark");
      assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["read", false]]);
      assert(textByRole(result, "tool").join("\n").includes(benchmark));
    },
  }], { flags, tools: ["read"] });
  const cwd = mkdtempSync(join(root, "moonshot-shadow-"));
  const projectMoonshot = join(cwd, ".omp", "skills", "moonshot");
  mkdirSync(projectMoonshot, { recursive: true });
  writeFileSync(join(projectMoonshot, "SKILL.md"), "---\nname: moonshot\ndescription: Project-owned fixture\n---\nPROJECT-MOONSHOT-BODY");
  await runRpc([
    stackTurn("Reduce latency tenfold and verify it.", false, noMoonshot),
    stackTurn("/skill:moonshot Compare this project fixture.", false, body => {
      assert(textByRole(body, "user").some(text => text.includes("PROJECT-MOONSHOT-BODY")));
    }),
  ], { flags: ["--offline"], tools: ["read"], saved: { cwd, configPath: config } });
  for (const stack of [false, true]) {
    await runRpc([{
      type: "prompt", message: stack ? `/superstack ${prompt}` : prompt,
      requests: 2, inspect: ([initial, result], receipts) => {
        assertStackPolicy(initial, stack, "before Moonshot skill read");
        assertStackPolicy(result, stack, "after Moonshot skill read");
        const system = textByRole(initial, "system", "developer").join("\n");
        assert(system.split("# Automatic Moonshot")[1]?.includes(moonshotPath), "automatic routing must point to the standalone ID");
        assert(!textByRole(initial).join("\n").includes(shipped), "the full Moonshot skill must not be preloaded");
        assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["read", false]]);
        assert(textByRole(result, "tool").some(text => text.includes(shipped)), "both routes must read the shipped standalone procedure");
      },
    }, { type: "goal", op: "get", status: null }], {
      flags: stack ? ["--offline", "--skills", "superstack,moonshot"] : flags, tools: ["read"],
    });
  }
  await runRpc([
    stackTurn("Plan improvements without editing.", false, body => {
      assert(!textByRole(body).join("\n").includes("# Automatic Moonshot"), "the existing flag must disable automatic selection");
    }),
    stackTurn("/skill:moonshot Try the local workload.", false, body => {
      assert(textByRole(body, "user").some(text => text.includes(shipped)), "disabling auto-selection must not disable explicit invocation");
    }),
    { type: "goal", op: "get", status: null },
  ], { flags: [...flags, "--super-workflows-disabled"], loadSkills: "without-reader" });
}

async function checkDecisionSkills(): Promise<void> {
  const separate = shippedDecisionBody(`${principleRoot}/separate-before-serializing-shared-state.md`);
  const idempotent = shippedDecisionBody(`${principleRoot}/make-operations-idempotent.md`);
  const premise = shippedDecisionBody(attackPremise);
  const verification = shippedDecisionBody(`${principleRoot}/verify-at-real-consumer.md`);
  const instructions = (body: unknown) => {
    const blocks = [...textByRole(body).join("\n").matchAll(/<omp-decision-skills>\n([\s\S]*?)\n<\/omp-decision-skills>/g)];
    assert(blocks.length <= 1, "a turn must not duplicate decision policy");
    if (!blocks.length) return [];
    return [...blocks[0][1].matchAll(/^- skill:\/\/([^\s:]+): /gm)].map(match => match[1]).sort();
  };
  await runRpc([
    stackTurn("기존 순수 계산 함수의 반환식을 단순화해.", false, body => {
      assert.deepEqual(instructions(body), [], "OFF must not advertise gated decision routes");
    }),
    localTurn("/superstack"),
    stackTurn("같은 상태 파일에 쓰는 작업자 두 명의 충돌을 고쳐줘.", true, body => {
      assert.deepEqual(instructions(body), ["correct"], "the independent correction procedure remains discoverable");
      const delivered = textByRole(body);
      assertBodyCopies(delivered, separate, 1, "the concurrent writes decision needs the full shared-state principle");
      assertBodyCopies(delivered, idempotent, 0, "concurrent writes do not imply retry or replay");
      assertBodyCopies(delivered, premise, 0, "concurrent writes do not imply repeatedly failed fixes");
    }),
  ], { flags: ["--offline", "--skills", "superstack,correct"], tools: ["read"] });

  await runRpc([
    localTurn("/superstack"),
    stackTurn("같은 요청이 두 번 전송되는 원인을 조사해.", true, body => {
      assertBodyCopies(textByRole(body), premise, 0, "an investigation alone does not establish repeatedly failed fixes");
    }),
    { type: "prompt", message: `같은 전제를 둔 두 번의 서로 다른 수정이 같은 확인에서 모두 실패했어. 다음 수정안을 정하기 전에 전제가 맞는지 확인해. ${decisionReadProbe}`,
      requests: 3, inspect: ([initial, result], receipts) => {
        assertBodyCopies(textByRole(initial), premise, 1, "repeated failure on the same premise must deliver the full principle before deciding");
        assert.equal(receipts.filter(r => r.toolCallId === decisionReadId && r.toolName === "read" && !r.isError).length, 1);
        assertBodyCopies(textByRole(result, "tool"), premise, 1, "the principle reference must still resolve through native read");
        assertBodyCopies(textByRole(result), premise, 1, "do not inject an automatic copy after the matching principle read");
      } },
  ], { flags: ["--offline", "--skills", "superstack"], tools: ["read"] });

  for (const [probe, calls, tools] of [
    [decisionCheckpointProbe, decisionCheckpointCalls, ["todo"]],
    [evalCheckpointProbe, evalCheckpointCalls, ["todo", "eval"]],
  ] as const) {
    await runRpc([
      localTurn("/superstack"),
      {
        type: "prompt", message: `Review the parser results and summarize what remains. ${probe}`,
        requests: 3, inspect: ([initial, inProgress, completed], receipts) => {
          assert.deepEqual(receipts.map(({ toolCallId, toolName, isError }) => [toolCallId, toolName, isError]),
            calls.map(({ id, name }) => [id, name, false]));
          assertBodyCopies(textByRole(initial), verification, 0, "review text alone does not request a verification check");
          assertBodyCopies(textByRole(inProgress), verification, 1, "the next request supplies the active checkpoint's full principle");
          assertBodyCopies(textByRole(inProgress, "tool"), verification, 1, "stateful continuation receives guidance in its pending tool result");
          assertBodyCopies(textByRole(completed), verification, 0, "a completed checkpoint stops routing its principle");
        },
      },
    ], { flags: ["--offline", "--skills", "superstack"], tools });
  }

  await runRpc([
    localTurn("/superstack"),
    {
      type: "prompt", message: `Summarize the pending work. ${resumeCheckpointProbe}`,
      requests: null, inspect: (bodies, receipts) => {
        assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["eval", false]]);
        assert(bodies.some(body => textByRole(body, "tool").some(text => text.includes(verification))));
      },
    },
    ...([
      ["계속해.", 1],
      ["계속 진행해 주세요.", 1],
      ["남은 작업 계속해줘", 1],
      ["Continue from the active checklist.", 1],
      ["Continue from the active checklist and keep the scope unchanged.", 1],
      ["Resume from the current checkpoint without changing the scope.", 1],
      ["Status.", 0],
      ["Summarize the available inputs.", 0],
    ] as const).map(([prompt, count]) => ({
      type: "prompt" as const, message: prompt, requests: null, inspect: (bodies: readonly unknown[]) => {
        const first = bodies.find(body => textByRole(body, "user").includes(prompt));
        assert(first, `the active OMP request must include ${prompt}`);
        assertBodyCopies(textByRole(first), verification, count,
          `only an explicit continuation inherits the prior turn's active checkpoint: ${prompt}`);
        assertBodyCopies(textByRole(first, "tool"), verification, 0, "the previous tool result is not current guidance");
      },
    })),
    {
      type: "prompt", message: `Mark the checkpoint complete. ${completeCheckpointProbe}`,
      requests: null, inspect: (_bodies, receipts) => {
        assert.deepEqual(receipts.map(({ toolName, isError }) => [toolName, isError]), [["eval", false]]);
      },
    },
    {
      type: "prompt", message: "Resume.", requests: null, inspect: ([initial]) => {
        assertBodyCopies(textByRole(initial), verification, 0,
          "resuming cannot resurrect a completed checkpoint");
      },
    },
  ], { flags: ["--offline", "--skills", "superstack"], tools: ["todo", "eval"] });

  const reference = readFileSync(join(packageRoot, "skills", "review-work", "references", "change-risk.md"), "utf8").trim();
  let readOnlyTools: string[] = [];
  await runRpc([
    stackTurn("기존 순수 함수만 점검해.", false, body => { readOnlyTools = offeredTools(body); }),
    {
      type: "prompt", message: `구버전 소비자가 지원되는 저장 형식을 바꾸기 전에 호환성 기준을 확인해. ${blastRadiusReadProbe}`,
      requests: 3, inspect: (bodies, receipts) => {
        for (const body of bodies) {
          const prompt = textByRole(body, "system", "developer", "user").join("\n");
          assert.deepEqual(instructions(body), ["review-work/references/change-risk.md"]);
          assert(!prompt.includes(reference), "blast-radius reference must not be preloaded");
          assert.deepEqual(offeredTools(body), readOnlyTools, "the blast-radius decision must not change the tool roster");
        }
        assert.equal(receipts.filter(r => r.toolCallId === decisionReadId && r.toolName === "read" && !r.isError).length, 1);
        assert(textByRole(bodies[1], "tool").some(text => text.includes(reference)),
          "the advertised blast-radius route must resolve to the existing reference");
      },
    },
  ], { flags: ["--offline", "--skills", "review-work"], tools: ["read"] });

  await runRpc([
    stackTurn("Use superstack to decide how to retry a write that changes state.", true, body => {
      assertBodyCopies(textByRole(body), idempotent, 1, "state-changing retries need the full idempotency principle");
    }),
    stackTurn("Inspect the next decision without edits.", false, body => {
      assert.deepEqual(instructions(body), []);
      assertBodyCopies(textByRole(body), idempotent, 0, "the one-turn grant must not leak the prior principle");
    }),
  ], { flags: ["--offline", "--skills", "superstack"], tools: ["read"] });
}

async function checkStandaloneWorkflows(): Promise<void> {
  const tasks = {
    arena: "두 초안을 비교하고 강점을 합쳐줘.",
    "design-code-architecture": "Compare two approaches for this contested state ownership design; don't implement it.",
    "assess-change-impact": "Review this wide diff for safety premises and counterexamples; don't change it.",
    "create-verification-skill": "Author and prove a reusable live verifier for this CLI.",
    "maintain-verification-skill": "Audit the existing live verification skill and drive each mapped feature.",
    "create-formal-verification-skill": "Author a reusable formal check of this retry invariant.",
    "maintain-formal-verification-skill": "Reconcile the formal model after the state transitions changed.",
    recall: "이 저장 형식 작업은 어디까지 했지?",
    "skill-authoring": "Draft a reusable skill without installing it.",
    "trace-forensics": "Diagnose an existing CPU profile without attaching to a running process.",
    refactor: "Simplify the parser without changing which inputs it accepts.",
    "improve-task-prompt": "/super-plan migrate the database",
    unslop: "/super-plan is not just useful, but crucial for our work.",
    "perf-issue": "Diagnose this one export slowdown from a trace.",
    hillclimb: "Iterate on export latency with a fixed target and regression gate.",
    "compare-approaches": "Compare two implementations under a shared rubric.",
    "verify-pull-requests": "Check the current pull request head and unresolved threads.",
  } as const;
  let ordinaryTools: string[] = [];
  const explicit = Object.entries(tasks).map(([name, task]) =>
    stackTurn(`/skill:${name} ${task}`, false, body => {
      const directory = join(packageRoot, "skills", name);
      const shipped = readFileSync(join(directory, "SKILL.md"), "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
      const user = textByRole(body, "user").join("\n");
      assert(user.includes(`[Skill directory: ${directory}]`) && user.includes(shipped) && user.includes(task),
        `native invocation must deliver the ${name} body and its argument`);
      assert.deepEqual(offeredTools(body), ordinaryTools, "native skill invocation does not grant tools");
      const delivered = textByRole(body).join("\n");
      assert(!delivered.includes(`<omp-${name}-pointer>`), `native ${name} delivery must not add a second skill pointer`);
      assert(!delivered.includes("<omp-super-plan-pointer>"), "literal prompt arguments may not route another workflow");
      assert(!textByRole(body, "system", "developer").join("\n").includes("<omp-super-policy>"));
    }));
  for (const name of ["unslop", "refactor"] as const) {
    const file = join(packageRoot, "skills", name, "SKILL.md");
    const shipped = readFileSync(file, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
    await runRpc([
      localTurn("/superstack"),
      stackTurn(`/${name} ${tasks[name]}`, false, body => {
        const delivered = textByRole(body).join("\n");
        assert(delivered.includes(shipped), `/${name} must deliver its own procedure on its first readerless invocation`);
        assert(textByRole(body, "user").some(text => text.includes(tasks[name])));
        assert(!offeredTools(body).includes("read"));
      }),
      localTurn("/superstack off"),
      stackTurn("Explain the previous result, without opening a skill.", false, body => {
        assert(!textByRole(body).join("\n").includes(shipped), `/${name} must not re-deliver its gated procedure after disabling`);
      }),
    ], { flags: ["--offline", "--skills", name], loadSkills: "without-reader" });
  }
  await runRpc([
    stackTurn("두 초안을 비교만 해줘. 현재 상태에서 작업을 재개하지 마.", false, body => {
      ordinaryTools = offeredTools(body);
      assert(!textByRole(body, "user").join("\n").includes("[Skill directory:"),
        "ordinary comparison and pause requests must not be rewritten into skill invocations");
      assert(!/^\s*- (?:improve-task-prompt|refactor|unslop)(?: \(|:)/m.test(textByRole(body, "system", "developer").join("\n")),
        "explicit-only skills must not be advertised in an ordinary turn");
    }),
    localTurn("/superstack"),
    // Check native invocations first, before slash-command pointers enter provider history.
    ...explicit,
    ...(["unslop", "refactor"] as const).map(name =>
      stackTurn(`/${name} ${tasks[name]}`, false, body => {
        const delivered = textByRole(body).join("\n");
        assert.equal(delivered.split(`<omp-${name}-pointer>`).length - 1, 1, "the slash command must point to the skill once");
        assert(delivered.includes(join(packageRoot, "skills", name, "SKILL.md")));
        assert(textByRole(body, "user").some(text => text.includes(tasks[name])), "the slash command preserves the task");
        assert(!delivered.includes("<omp-super-plan-pointer>") && !delivered.includes("<omp-super-policy>"));
        assert.deepEqual(offeredTools(body), ordinaryTools, "the slash command does not grant tools");
      })),
    stackTurn("Continue with an unrelated explanation.", true, body => {
      assert(!textByRole(body, "system", "developer").join("\n").includes("<omp-super-policy>"), "a rewrite must not arm later turns");
    }),
  ], { flags: ["--offline", "--skills", Object.keys(tasks).join(",")], loadSkills: "without-reader" });
}

async function checkModelGoalInterruptions(): Promise<void> {
  const objective = "Decrypt the isolated fixture and verify its checksum";
  const beforeGoal = "SUPER-GOAL-TREE-BEFORE-CREATE";
  let beforeGoalLeaf = "";
  let sessionId: string | undefined;
  const sameSession = (state: unknown) => {
    assert(typeof state === "object" && state !== null && "sessionId" in state && typeof state.sessionId === "string");
    if (sessionId === undefined) sessionId = state.sessionId;
    else assert.equal(state.sessionId, sessionId, "tree navigation must stay inside the original session");
  };
  let goalId: string | undefined;
  const sameGoal = (goal: unknown) => {
    assert(typeof goal === "object" && goal !== null && "id" in goal && typeof goal.id === "string" &&
      "objective" in goal && goal.objective === objective, "RPC must read back the test goal");
    if (goalId === undefined) goalId = goal.id;
    else assert.equal(goal.id, goalId, "model and operator actions must preserve goal identity");
  };
  const attempt = (fixture: GoalScenario): ControlProbe => ({
    type: "prompt",
    message: "command" in fixture ? `${fixture.command} ${fixture.userText}` : fixture.userText,
    requests: null,
    inspect: (bodies, receipts) => {
      const isReview = (body: unknown) => goalReviewScenario(body) === fixture;
      const expectedReviews = fixture === goalScenarios.nativeStop ? 2 : 1;
      assert.equal(bodies.filter(isReview).length, expectedReviews,
        `expected ${expectedReviews} tool-free assessment(s) with current-turn history for ${fixture.userText}`);
      const turns = bodies.filter(body => !isReview(body));
      assert(turns.length && turns.every(body => goalScenarioFor(textByRole(body, "user").at(-1)) === fixture),
        `unexpected request outside the main turn and its assessment for ${fixture.userText}`);
      const [main] = turns;
      const tools = offeredTools(main);
      for (const { name } of fixture.calls) {
        assert(tools.includes(name), `the main turn must be offered the native ${name} tool`);
      }
      if (fixture === goalScenarios.branchAsk) {
        const history = textByRole(main, "user");
        const hasPrompt = (text: string) => history.some(user => user.includes(text));
        assert(hasPrompt(beforeGoal) && !hasPrompt(goalScenarios.sameEvidence.userText),
          `wrong branch for ask: before-create=${hasPrompt(beforeGoal)}, earlier-attempt=${hasPrompt(goalScenarios.sameEvidence.userText)}, user messages=${JSON.stringify(history.map(text => text.slice(-180)))}`);
      }
      assert.deepEqual(receipts.map(receipt => [receipt.toolCallId, receipt.toolName, receipt.isError]),
        fixture.calls.map(call => [call.id, call.name, call.refused]), JSON.stringify(receipts));
      // The judge must see the stop when reviewing the ask, but that review
      // must not itself authorize the subsequent pause.
      if (fixture === goalScenarios.nativeStop) {
        const ask = fixture.calls[0];
        const firstResult = bodies.findIndex(body => !isReview(body) && hasProviderToolResult(body, ask.id));
        assert(firstResult > 0, "the model must receive the irrelevant ask's refusal");
        assert.equal(bodies.slice(0, firstResult).filter(isReview).length, 1,
          "the judge must assess evidence of the whole-goal stop when reviewing the ask");
      }
      for (const { id, refused } of fixture.calls) {
        if (refused) assert(hasProviderToolResult(turns.at(-1), id), `the main turn must receive the native refusal for ${id}`);
      }
    },
  });
  const { sameEvidence, branchAsk, nativeStop, blocker } = goalScenarios;
  const messageOffset = messageTypes.length;
  // Bypass the general tool approval gate so only the goal policy can refuse.
  await runRpc([
    beforeGoal,
    { type: "rpc", command: () => ({ type: "get_state" }), inspect: sameSession },
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => { beforeGoalLeaf = sessionLeaf(data); } },
    { type: "goal", op: "create", objective, status: "active", inspect: sameGoal },
    attempt(sameEvidence),
    { type: "goal", op: "get", status: "active", inspect: sameGoal },
    { type: "rpc", command: () => ({ type: "navigate_tree", entryId: beforeGoalLeaf }) },
    { type: "rpc", command: () => ({ type: "get_entries" }), inspect: data => {
      assert.equal(sessionLeaf(data), beforeGoalLeaf, "navigate to the leaf before the native goal record");
    } },
    { type: "rpc", command: () => ({ type: "get_state" }), inspect: sameSession },
    { type: "goal", op: "get", status: "active", inspect: sameGoal },
    attempt(branchAsk),
    { type: "goal", op: "get", status: "active", inspect: sameGoal },
    attempt(nativeStop),
    { type: "goal", op: "get", status: "paused", inspect: sameGoal },
    { type: "goal", op: "resume", status: "active", inspect: sameGoal },
    attempt(blocker),
    { type: "goal", op: "get", status: "paused", inspect: sameGoal },
    { type: "goal", op: "resume", status: "active", inspect: sameGoal },
    { type: "goal", op: "pause", status: "paused", inspect: sameGoal },
    { type: "goal", op: "resume", status: "active", inspect: sameGoal },
  ], { flags: ["--offline", "--skills", "superstack", "--approval-mode", "yolo"], tools: ["goal", "ask"], forbidDialogs: true });
  assert.equal(messageTypes.slice(messageOffset).filter(type => type === "skill-prompt").length, 1,
    "the whole-goal stop must be delivered through OMP's native skill dispatch");
}

async function checkExistingSuper(): Promise<void> {
  const rejectionOffset = requests.length;
  const rejected = Bun.spawn([
    "omp", "--mode", "json", "--no-tools", "--no-extensions", "-e", packageRoot, "-e", providerExtension,
    "--model", "omp-super-probe/gpt-6.1-sol", "--cwd", root, "--no-session", "Must not start a model turn",
  ], { cwd: root, env: hostEnv, stdin: "ignore", stdout: "ignore", stderr: "pipe", timeout: 10000 });
  const [rejectedExit, rejectedError] = await Promise.all([rejected.exited, new Response(rejected.stderr).text()]);
  assert.equal(rejectedExit, 2, rejectedError);
  assert.match(rejectedError, /--no-tools cannot be combined with --extension, -e/);
  assert.equal(requests.length, rejectionOffset, "the CLI must reject explicit extensions before a model turn");

  const directive = readFileSync(new URL("../skills/super/SKILL.md", import.meta.url), "utf8").split("<super-mode>")[1].split("</super-mode>")[0];
  for (const model of ["gpt-6-astra", "gpt-6-astra-fast", "gpt-6.1-sol", "gpt-6-sol", "gpt-6-luna-fast", "claude-haiku-5.5", "gemini-4-argon"]) {
    const [prompt] = await run(["/super validate the shared directive"], [], undefined, undefined, model);
    assert(prompt.includes(`<super-mode>${directive}</super-mode>`));
  }
  for (const model of ["claude-haiku-5.5", "claude-fable-5.2", "gpt-6.1-terra", "gpt-6.2-astra", "gpt-6.2-sol", "swe-2-1"]) {
    const [prompt] = await run(["verify the selected model profile"], [], undefined, undefined, model);
    const request = requests.at(-1);
    const profile = renderPreset({ provider: "omp-super-probe", id: model, name: model }, { surface: "app", toolNames: offeredTools(request) });
    assert(profile);
    if (model === "swe-2-1") assert.equal(profile.name, "kimi-k3");
    assert(prompt.includes(`<omp-model-preset>\n${profile.prompt}\n</omp-model-preset>`), `actual provider request must contain the shipped ${model} profile`);
    assert(typeof request === "object" && request !== null && "model" in request);
    assert.equal(request.model, model, "prompt routing must not change the requested model");
  }
  const workflows = [
    ["super-plan", "ultrathink-notice"],
    ["super-run", "orchestrate-notice"], ["super-research", "workflow-notice"], ["super-graph", "workflow-notice"],
  ] as const;
  const superSkills = ["super", ...workflows.map(([name]) => name)];
  await runRpc([
    localTurn("/superstack"),
    { type: "rpc", command: () => ({ type: "get_available_commands" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "commands" in data && Array.isArray(data.commands));
      const commands: unknown[] = data.commands;
      const sources = new Map<string, unknown>();
      for (const entry of commands) {
        assert(typeof entry === "object" && entry !== null && "name" in entry && typeof entry.name === "string" && "source" in entry);
        sources.set(entry.name, entry.source);
      }
      for (const name of superSkills) {
        assert.equal(sources.get(name), "extension", `discoverable SUPER command: /${name}`);
      }
      for (const entry of readdirSync(join(packageRoot, "skills"), { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        assert.equal(sources.get(`skill:${entry.name}`), "skill", `discoverable native skill: /skill:${entry.name}`);
      }
      assert.equal(sources.get("computer"), "builtin", "OMP's native /computer command must remain available");
      assert.equal(sources.get("init"), "file", "OMP's stock /init prompt must remain available");
    } },
    "inspect installed skill metadata",
  ], { loadSkills: true });
  for (const name of ["browser", "debugging", "review-work", "eval-integrity", "visual-qa", "visualize", "frontend", "data-scientist", "unslop", "reflection", "refactor"]) {
    const command = name === "browser" ? "web-browser" : name;
    const invocation = `/${command} exercise installed routing`;
    const [prompt] = stackSkillNames.includes(name)
      ? await runRpc([localTurn("/superstack"), invocation], { flags: ["--offline", "--skills", name], loadSkills: "without-reader" })
      : await run([invocation]);
    const body = JSON.stringify(requests.at(-1));
    assert(body.includes(`<omp-${name}-pointer>`), `real command must resolve its skill pointer: ${name}`);
    assert(body.includes(join(packageRoot, "skills", name, "SKILL.md")));
    assert(!prompt.includes("<omp-super-policy>"));
  }
  {
    const name = "review-work";
    for (const args of ["", "super verify this local probe", "super-plan plan this local probe"]) {
      const offset = requests.length;
      const messageOffset = messageTypes.length;
      const prompts = await runRpc([`/skill:${name}${args ? ` ${args}` : ""}`, "continue"],
        { flags: ["--skills", name], loadSkills: "without-reader" });
      assert.equal(prompts.length, 2);
      assert.equal(messageTypes.slice(messageOffset).filter(type => type === "skill-prompt").length, 1,
        `${name} must use native skill dispatch`);
      for (const prompt of prompts) assert.equal(prompt.includes("<omp-super-policy>"), args !== "", `native skill body must not activate SUPER: ${name}`);
      assert.equal(JSON.stringify(requests[offset]).includes("<omp-super-plan-pointer>"), args.startsWith("super-plan"), `only explicit arguments select planning: ${name}`);
      assert(!JSON.stringify(requests[offset]).includes(`<omp-${name}-pointer>`), "already-expanded native skill must not receive a duplicate pointer");
    }
  }

  const nativeArgs = "Explain the local example.";
  await runRpc([nativeArgs], { flags: ["--skills", "super"], loadSkills: "without-reader" });
  // OMP may add native schemas to an empty allowlist. Compare to the real
  // baseline; no reader or bridge should be needed for native skill expansion.
  const baseline = offeredTools(requests.at(-1));
  assert(!baseline.some(name => ["read", "bash", "eval"].includes(name)));
  for (const skill of superSkills) {
    const offset = requests.length;
    const customOffset = messageTypes.length;
    const prompts = await runRpc([`/skill:${skill} ${nativeArgs}`, "Continue explaining.", { type: "goal", op: "get", status: null }],
      { flags: ["--skills", skill], loadSkills: "without-reader" });
    assert.equal(messageTypes.slice(customOffset).filter(type => type === "skill-prompt").length, 1,
      `${skill} must use native skill dispatch exactly once`);
    const request = requests[offset];
    assert.deepEqual(offeredTools(request), baseline, `native skill must not grant tools: ${skill}`);
    const directory = join(packageRoot, "skills", skill);
    const body = readFileSync(join(directory, "SKILL.md"), "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
    const user = textByRole(request, "user").join("\n");
    const header = `[IMPORTANT: User invoked the "${skill}" skill; follow its instructions. Full skill below.]`;
    const directoryMarker = `[Skill directory: ${directory}]`;
    const start = user.indexOf(header);
    const end = user.indexOf(directoryMarker);
    assert(start >= 0 && end > start, `${skill} must deliver the native skill envelope`);
    // OMP normalizes blank lines and table-cell padding in native skill messages.
    const lines = (text: string) => text.split(/\r?\n/).map(line => line.trimEnd())
      .map(line => line.startsWith("|") ? line.replace(/[ \t]*\|[ \t]*/g, "|") : line).filter(Boolean);
    const delivered = user.slice(start + header.length, end).trimEnd().replace(/\n---$/, "");
    assert.deepEqual(lines(delivered), lines(body), `${skill} body must arrive in the user message without a reader`);
    assert.equal(user.split(directoryMarker).length - 1, 1, `${skill} must resolve its shipped directory once`);
    assert(user.includes(`User: ${nativeArgs}`), `${skill} must preserve its original arguments`);
    assert(!textByRole(request).join("\n").includes(`<omp-${skill}-pointer>`), `native skill must not receive a duplicate pointer: ${skill}`);
    assert(prompts.every(prompt => !prompt.includes("<omp-super-policy>")), `${skill} must not arm SUPER by itself`);
  }

  const armed = await run(["/super verify this local probe", "continue"]);
  assert.equal(armed.length, 2);
  for (const prompt of armed) {
    assert(prompt.includes(`<super-mode>${directive}</super-mode>`), "actual provider request must contain the shared shipped directive");
    assert.equal(prompt.split("<omp-super-policy>").length - 1, 1, "policy must not duplicate on follow-up");
    assert.equal(prompt.split("<omp-model-preset>").length - 1, 1, "model preset must coexist with SUPER");
  }
  for (const text of [
    "Explain the quoted token `super`.", "Explain super", "Explain /super", "What does /super-plan do?", "Explain super-plan",
    "Please use super-research for this task", "Please use /super-research for this task",
    "Do not use tmux, but super verify this local probe", "Read doc/super/notes.md", "Do not use super; fix this normally",
    "> super-plan the old task", "[REPORT] worker mentioned super-research", "see https://example.com/search?q=super",
  ]) {
    const [prompt] = await run([text]);
    assert(!prompt.includes("<omp-super-policy>"), `reference must not arm: ${text}`);
    assert(!JSON.stringify(requests.at(-1)).includes("-pointer>"), `reference must not inject a skill pointer: ${text}`);
  }
  const [graph] = await run(['/super-graph plan the migration of `<skill name="super-graph">`']);
  assert(!graph.includes("<omp-super-policy>"), "graph must not arm SUPER");
  assert(JSON.stringify(requests.at(-1)).includes("<omp-super-graph-pointer>"), "a quoted tag must not suppress a real graph invocation");
  const [contrast] = await run(["/super Do not use tmux, but verify this local probe"]);
  assert(contrast.includes("<omp-super-policy>"));
  const disabled = await run(["super verify this probe"], ["--super-disabled"]);
  assert.equal(disabled.length, 1);
  assert(!disabled[0].includes("<omp-super-policy>"));
  for (const [command, notice] of workflows) {
    const noticeOffset = messageTypes.length;
    const specialised = await runRpc([`/${command} exercise this local probe`], { model: "gemini-4-argon", tools: ["task", "eval"] });
    assert.equal(specialised.length, 1);
    assert.equal(specialised[0].includes("<omp-super-policy>"), command !== "super-graph");
    const request = JSON.stringify(requests.at(-1));
    assert(request.includes(`<omp-${command}-pointer>`), `${command} must use its canonical workflow marker`);
    assert(request.includes(join(packageRoot, "skills", command, "SKILL.md")), `${command} must route to the canonical workflow`);
    assert.deepEqual(messageTypes.slice(noticeOffset).filter(type => nativeNotices.includes(type)), [notice], `${command} must activate its native execution mode exactly once`);
  }
  for (const [input, expected] of [
    ["super-plan exercise bare command", ["ultrathink-notice"]],
    ["super-run workflowz exercise override", ["workflow-notice"]],
    ["Explain `/super-plan`", []],
    ["super-research exercise bare command", ["workflow-notice"]],
    ["super-graph exercise bare command", ["workflow-notice"]],
    ["/super-run workflowz exercise override", ["workflow-notice"]],
    ["/super-run use workflowz.", ["workflow-notice"]],
    ["/super-run read workflowz.ts", ["orchestrate-notice"]],
    ["/super-plan jevify exercise override", ["jevify-notice"]],
    ["/super-research workflowz exercise explicit default", ["workflow-notice"]],
    ["/super-plan", ["ultrathink-notice"]],
    ["Explain `super-plan`", []],
  ] as const) {
    const noticeOffset = messageTypes.length;
    await run([input], [], undefined, undefined, "gpt-6-astra", false, ["task", "eval"]);
    assert.deepEqual(messageTypes.slice(noticeOffset).filter(type => nativeNotices.includes(type)), [...expected], input);
  }
  for (const streamingBehavior of ["steer", "followUp"] as const) {
    const noticeOffset = messageTypes.length;
    await run(["super-run exercise RPC prompt delivery"], [], undefined, undefined, "gpt-6-astra", false, ["task", "eval"], streamingBehavior);
    assert.deepEqual(messageTypes.slice(noticeOffset).filter(type => nativeNotices.includes(type)), ["orchestrate-notice"]);
  }
  await checkSuperChillax();
  const disabledConfigRoot = mkdtempSync(join(tmpdir(), "omp-native-keywords-"));
  try {
    const configPath = join(disabledConfigRoot, "config.yml");
    for (const config of ["magicKeywords:\n  enabled: false\n", "magicKeywords:\n  workflow: false\n"]) {
      writeFileSync(configPath, config);
      const noticeOffset = messageTypes.length;
      await run(["/super-research exercise disabled native setting"], ["--config", configPath], undefined, undefined, "gpt-6-astra", false, ["task", "eval"]);
      assert.deepEqual(messageTypes.slice(noticeOffset).filter(type => nativeNotices.includes(type)), []);
    }
  } finally { rmSync(disabledConfigRoot, { recursive: true, force: true }); }
  for (const [flags, tools] of [[["--super-workflows-disabled"], ["task", "eval"]], [[], ["read"]]]) {
    const noticeOffset = messageTypes.length;
    await run(["/super-research exercise unavailable native workflow"], flags, undefined, undefined, "gpt-6-astra", false, tools);
    assert.deepEqual(messageTypes.slice(noticeOffset).filter(type => nativeNotices.includes(type)), []);
  }
  const plainOffset = messageTypes.length;
  await run(["/super exercise native ownership"], [], undefined, undefined, "gpt-6-astra", false, ["task", "eval"]);
  assert.deepEqual(messageTypes.slice(plainOffset).filter(type => nativeNotices.includes(type)), [], "plain SUPER must not implicitly select a specialised native mode");
  const explicitOffset = messageTypes.length;
  const [combined] = await run(["/super ultrathink orchestrate workflowz jevify exercise native ownership"], [], undefined, undefined, "gpt-6-astra", false, ["task", "eval"]);
  assert.deepEqual(messageTypes.slice(explicitOffset).filter(type => nativeNotices.includes(type)).sort(), nativeNotices.toSorted(), "explicit native modes must retain their own notices exactly once");
  assert.equal(combined.split("<omp-super-policy>").length - 1, 1);
  await checkResearchContinuation();
  await checkSavedContinuationControls();
  await checkRunContinuation();
  const offset = requests.length;
  const [held] = await run([
    { type: "prompt", message: "/stop-continuation", requests: 0, local: true, notice: "continuation stopped for this session" },
    { type: "prompt", message: "Ordinary follow-up while held", requests: 1 },
    { type: "prompt", message: "/resume-continuation", requests: 2, notice: "Requested resumption" },
  ], [], "research");
  assert(held.includes("<omp-super-continuation-paused>"));
  assert(!JSON.stringify(requests[offset]).includes("Resume SUPER Research from"));
  assert(JSON.stringify(requests[offset + 1]).includes("Resume SUPER Research from"));
  const rpcGoal = await run([
    { type: "goal", op: "create", objective: "Independent RPC-native goal", status: "active" },
    { type: "prompt", message: "/stop-continuation", requests: 0, local: true, notice: "op=pause" },
    { type: "goal", op: "get", status: "active" },
    { type: "goal", op: "pause", status: "paused" },
    { type: "prompt", message: "/resume-continuation", requests: 0, local: true, notice: "op=resume" },
    { type: "goal", op: "get", status: "paused" },
  ], ["--no-skills"], undefined, undefined, "gpt-6.1-sol", false, ["goal"]);
  assert.equal(rpcGoal.length, 0);
  for (const provider of ["deepseek", "omp-third-party-probe"]) {
    const [prompt] = await run(["verify the selected model profile"], [], undefined, provider);
    const profile = renderPreset({ provider, id: "deepseek-v4-flash-superkit-local-probe", name: "DeepSeek V4 Flash" }, { surface: "app", toolNames: offeredTools(requests.at(-1)) });
    assert(profile);
    assert(prompt.includes(`<omp-model-preset>\n${profile.prompt}\n</omp-model-preset>`), "actual provider request must contain the provider-specific shipped profile");
  }
  const definition = (request: unknown, name: string) => {
    assert(typeof request === "object" && request !== null && "tools" in request && Array.isArray(request.tools));
    const tool: unknown = request.tools.find((entry: unknown) =>
      typeof entry === "object" && entry !== null && "function" in entry && typeof entry.function === "object"
      && entry.function !== null && "name" in entry.function && entry.function.name === name,
    );
    assert(typeof tool === "object" && tool !== null && "function" in tool && typeof tool.function === "object" && tool.function !== null,
      `provider request must expose ${name} directly`);
    const spec = tool.function;
    assert("description" in spec && typeof spec.description === "string", `${name} must have a native description`);
    return { description: spec.description, parameters: "parameters" in spec ? spec.parameters : undefined };
  };
  // Without eval, drive the native todo directly instead of pinning help text.
  const todoOffset = requests.length;
  const [toolPrompt] = await runRpc([{
    type: "prompt", message: `Verify the direct task and todo contracts. ${todoProbe}`,
    requests: todoCalls.length + 1, inspect: (_bodies, receipts) => {
      assert.deepEqual(receipts.map(({ toolName, toolCallId, isError }) => [toolName, toolCallId, isError]),
        todoCalls.map(({ name, id }) => [name, id, false]));
      const view = receipts.find(receipt => receipt.toolCallId === todoViewId)?.result;
      assert(typeof view === "object" && view !== null && "details" in view);
      const details = view.details;
      assert(typeof details === "object" && details !== null && "phases" in details && Array.isArray(details.phases));
      const items = details.phases.flatMap((phase: unknown) => {
        assert(typeof phase === "object" && phase !== null && "tasks" in phase && Array.isArray(phase.tasks));
        return phase.tasks;
      });
      assert.deepEqual(items, [
        { content: todoTarget, status: "completed" },
        { content: todoUnrelated, status: "in_progress" },
      ], "native todo must complete exactly the requested entry");
    },
  }], { tools: ["task", "wait", "todo", "bash"] });
  const directRequest = requests[todoOffset];
  assert(toolPrompt.includes("Never make a todo-only turn: emit todo in the same response as the next real tool call."));
  const { description: taskDescription, parameters: taskParameters } = definition(directRequest, "task");
  assert(taskDescription.includes("Supply authoritative inputs, numbered must-do steps, allowed write scope, forbidden deviations and concrete success criteria."));
  assert(taskDescription.includes("Supply the diff, affected contracts and existing QA evidence."));
  assert(taskDescription.includes("Supply the scope and trust boundaries."));
  assert(typeof taskParameters === "object" && taskParameters !== null && "properties" in taskParameters && typeof taskParameters.properties === "object" && taskParameters.properties !== null);
  assert("context" in taskParameters.properties && "tasks" in taskParameters.properties);
  assert("required" in taskParameters && Array.isArray(taskParameters.required) && taskParameters.required.includes("context") && taskParameters.required.includes("tasks"));
  const taskArray = taskParameters.properties.tasks;
  assert(typeof taskArray === "object" && taskArray !== null && "items" in taskArray);
  const taskItems = taskArray.items;
  assert(typeof taskItems === "object" && taskItems !== null && "properties" in taskItems && typeof taskItems.properties === "object" && taskItems.properties !== null);
  assert("task" in taskItems.properties && "solutionSpace" in taskItems.properties);
  for (const forbidden of ["category", "subagent_type", "prompt", "load_skills", "run_in_background"]) {
    assert(!(forbidden in taskParameters.properties), `native task schema must not expose legacy field: ${forbidden}`);
  }
  const [evalPrompt] = await run(["inspect the native eval shell-helper contract"], [], undefined, undefined, "gpt-6.1-sol", false, ["task", "wait", "todo", "eval", "bash"]);
  const { description: evalDescription } = definition(requests.at(-1), "eval");
  assert(!evalPrompt.includes("Use `sh()`"), "model presets must leave shell-helper contracts to native eval documentation");
  const shSignature = evalDescription.split("\n").find(line => line.includes("sh(command,") && line.includes("embedded bash engine"));
  assert(shSignature?.includes("runs to completion (never backgrounded)"), "native eval must retain the shell helper's completion contract");
  assert(evalDescription.includes("stdout+stderr") && evalDescription.includes("ShellError"));
}

async function checkResearchContinuation(): Promise<void> {
  await runRpc([
    { type: "rpc", command: () => ({ type: "get_available_commands" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "commands" in data && Array.isArray(data.commands));
      const names = new Set(data.commands.map((command: { name: string }) => command.name));
      assert(names.has("super-research") && names.has("skill:super-research"));
      assert(!names.has("super-loop") && !names.has("skill:super-loop"));
    } },
    { type: "prompt", message: "/super-research exercise the current research checkpoint", requests: 2,
      inspect: ([first, resumed]) => {
        assert(textByRole(first).some(text => text.includes("<omp-super-research-pointer>")));
        assert(continuationState && textByRole(resumed).some(text => text.includes(`Resume SUPER Research from ${continuationState.path}`)));
      } },
  ], { continuation: "research", flags: ["--offline"], loadSkills: true });
  await runRpc([
    { type: "prompt", message: "/super-research inspect the blocked checkpoint", requests: 1 },
  ], { continuation: "research-blocked", flags: ["--offline"], loadSkills: true });
}

async function checkSavedContinuationControls(): Promise<void> {
  const cwd = mkdtempSync(join(root, "saved-continuation-"));
  const saved = { cwd, configPath: config };
  const flags = ["--offline", "--session-dir", cwd];
  let sessionPath = "";
  let sessionId = "";
  await runRpc([
    { type: "prompt", message: "/stop-continuation", local: true, requests: 0 },
    { type: "rpc", command: () => ({ type: "get_state" }), inspect: data => {
      assert(typeof data === "object" && data !== null && "sessionFile" in data && typeof data.sessionFile === "string");
      assert("sessionId" in data && typeof data.sessionId === "string");
      assert(!relative(cwd, data.sessionFile).startsWith(".."), "session must stay in the isolated fixture");
      sessionPath = data.sessionFile;
      sessionId = data.sessionId;
    } },
  ], { saved, flags });
  const assertPaused = (paused: boolean) => ([body]: readonly unknown[]) => {
    const system = textByRole(body, "system").join("\n");
    assert.equal(system.includes("<omp-super-continuation-paused>"), paused);
  };
  const resume = { type: "prompt", message: "/resume-continuation", local: true } as const;
  const reopened = { ...saved, sessionPath };
  await runRpc([{ type: "prompt", message: "Confirm receipt of the pending work note.", inspect: assertPaused(true) },
    { ...resume, notice: "disabled by --super-continuation-disabled" }],
    { saved: reopened, flags: [...flags, "--super-continuation-disabled"] });
  await runRpc([{ type: "prompt", message: "Confirm the previous note.", inspect: assertPaused(true) },
    { ...resume, notice: "No eligible work was queued" }], { saved: reopened, flags });
  await runRpc([{ type: "prompt", message: "Confirm the updated note.", inspect: assertPaused(false) }],
    { saved: reopened, flags });

  const researchDirectory = join(cwd, "doc/super-research", sessionId);
  mkdirSync(researchDirectory, { recursive: true });
  writeFileSync(join(researchDirectory, "goals.json"), JSON.stringify({ status: "active", goals: [{ status: "pending" }] }));
  await runRpc([
    { type: "prompt", message: "Confirm this unrelated note.", requests: 1 },
    { type: "prompt", message: "/resume-continuation", requests: 2, inspect: ([body]) => {
      assert(textByRole(body, "user").some(text => text.includes("Resume SUPER Research from")));
    } },
    { ...resume, notice: "already authorized" },
  ], { saved: reopened, flags });
}

async function checkRunContinuation(): Promise<void> {
  for (const state of ["run", "run-blocked", "run-mixed", "run-native"] as const) {
    const replies = await run(["/super-run inspect the selected approved plan"], [], state);
    assert.equal(replies.length, 1, `retired ${state} records must not schedule an extension continuation`);
  }
}

async function checkSuperChillax(): Promise<void> {
  const watch = [...nativeNotices, "chillax-notice"];
  const probe = (cases: readonly (readonly [string, readonly string[], string?, boolean?])[], flags: string[] = []) => {
    let offset = messageTypes.length;
    return runRpc(cases.map(([message, expected, literal, superstack]): ControlProbe => ({
      type: "prompt", message,
      inspect: ([body]) => {
        assert.deepEqual(messageTypes.slice(offset).filter(type => watch.includes(type)), expected, message);
        offset = messageTypes.length;
        if (literal) {
          assert(textByRole(body, "user").some(text => text.includes(literal)),
            `the current input preserves the literal text: ${message}`);
        }
        if (superstack) assertStackPolicy(body, true, "Superstack keyword still matches the delivered input");
      },
    })), { tools: ["task", "eval"], flags });
  };
  await probe([
    ["chillax explain briefly", ["chillax-notice"]],
    ["Explain `/super-plan` using chillax", ["chillax-notice"]],
    ["/super-plan chillax inspect only", ["ultrathink-notice"], "<code>chillax</code> inspect only"],
    ["/super-run workflowz chillax inspect only", ["workflow-notice"], "<code>chillax</code> inspect only"],
    ["/super-run explain `chillax` without invoking it", ["orchestrate-notice"], "explain `chillax` without invoking it"],
    ["/super-plan chillax` inspect trailing delimiter", ["ultrathink-notice"], "<code>chillax</code>` inspect trailing delimiter"],
    ["/super-plan `chillax inspect leading delimiter", ["ultrathink-notice"], "`<code>chillax</code> inspect leading delimiter"],
    ["super-plan preserve ` before chillax then inspect", ["ultrathink-notice"], "preserve ` before <code>chillax</code> then inspect"],
  ]);
  await probe([
    ["super-research chillax compare sources", ["workflow-notice"], "<code>chillax</code> compare sources"],
  ]);
  await probe([
    ["/skill:super-plan chillax inspect as a native skill", [], "<code>chillax</code> inspect as a native skill"],
  ]);
  await probe([
    ["super superstack chillax inspect only", [], "<code>chillax</code> inspect only", true],
    ["chillax continue in the same active SUPER session", [], "<code>chillax</code> continue in the same active SUPER session"],
  ]);
  await probe([
    ["/super-plan chillax inspect only", ["chillax-notice"]],
  ], ["--super-workflows-disabled"]);
  for (const [input, chillax] of [
    ["super-plan chillax direct CLI super check", false],
    ["chillax direct CLI ordinary check", true],
  ] as const) {
    const offset = requests.length;
    const child = Bun.spawn([
      "omp", "--print", "--mode", "json", "--no-extensions", "-e", packageRoot, "-e", providerExtension,
      "--model", `omp-super-probe/${defaultProbeModel}`, "--cwd", root, "--config", config,
      "--no-session", "--no-lsp", "--tools", "task,eval", input,
    ], { cwd: root, env: hostEnv, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    const [out, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
    assert.equal(code, 0, stderr);
    assert.equal(out.includes('"customType":"chillax-notice"'), chillax, input);
    const [body] = requests.slice(offset);
    const expected = chillax ? input : input.replace("chillax", "<code>chillax</code>");
    assert(textByRole(body, "user").some(text => text.includes(expected)), input);
  }
}

try {
  if (process.argv.includes("--stack-default-only")) {
    await checkStackStartupDefault();
  } else if (process.argv.includes("--goal-only")) {
    await checkModelGoalInterruptions();
  } else if (process.argv.includes("--decision-skills-only")) {
    await checkPreEdit();
    await checkDecisionSkills();
  } else if (process.argv.includes("--skill-gate-only")) {
    await checkSuperstackSkillGate();
  } else if (process.argv.includes("--research-continuation-only")) {
    await checkResearchContinuation();
  } else if (process.argv.includes("--run-continuation-only")) {
    await checkRunContinuation();
  } else if (process.argv.includes("--chillax-only")) {
    await checkSuperChillax();
  } else {
    if (!process.argv.includes("--superstack-only")) {
      await checkModelGoalInterruptions();
      await checkExistingSuper();
    }
    await checkSuperstack();
  }
} finally {
  await server.stop(true);
  rmSync(root, { recursive: true, force: true });
}
console.log(JSON.stringify({ status: "PASS", requests: requests.length, ...(stackPolicyBytes ? { stackPolicyBytes } : {}) }));
