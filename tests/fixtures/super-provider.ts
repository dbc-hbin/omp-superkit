import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface ProbeContext { cwd: string; sessionManager: { getSessionId(): string } }
interface ProbeApi {
  registerProvider(name: string, config: unknown): void;
  on(event: "session_start", handler: (event: unknown, ctx: ProbeContext) => void): void;
}
export default function probe(pi: ProbeApi): void {
  const provider = process.env.SUPERKIT_SUPER_PROBE_PROVIDER || undefined;
  const model = process.env.SUPERKIT_SUPER_PROBE_MODEL || "gpt-6.1-sol";
  pi.registerProvider(provider ?? "omp-super-probe", {
    baseUrl: process.env.SUPERKIT_SUPER_PROBE_BASE_URL,
    apiKey: "local-test-only",
    api: "openai-completions",
    models: [{
      id: provider ? "deepseek-v4-flash-superkit-local-probe" : model, name: provider ? "DeepSeek V4 Flash" : model, api: "openai-completions",
      baseUrl: process.env.SUPERKIT_SUPER_PROBE_BASE_URL,
      reasoning: false, input: ["text"], contextWindow: 131072, maxTokens: 256,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    }],
  });
  if (process.env.SUPERKIT_SUPER_PROBE_CONTINUATION) pi.on("session_start", (_event, ctx) => {
    const id = ctx.sessionManager.getSessionId();
    const kind = process.env.SUPERKIT_SUPER_PROBE_CONTINUATION;
    let path: string;
    const research = kind === "research" || kind === "research-blocked";
    if (research) {
      const dir = join(ctx.cwd, "doc/super-research", id);
      mkdirSync(dir, { recursive: true });
      path = join(dir, "goals.json");
      const goals = [
        { id: "collect", status: "blocked", depends_on: [] },
        { id: "deliver", status: "pending", depends_on: ["collect"] },
      ];
      if (kind === "research") goals.push({ id: "independent", status: "pending", depends_on: [] });
      writeFileSync(path, JSON.stringify({ status: "active", goals }));
    } else if (kind === "run-native") {
      mkdirSync(join(ctx.cwd, "doc"), { recursive: true });
      path = join(ctx.cwd, "doc/boulder.json");
      writeFileSync(path, JSON.stringify({ schema_version: 2, works: { probe: {
        status: "active", session_ids: ["omp:" + id], active_plan: "local://approved-plan.md",
        execution_tasks: [{ plan_ref: "Approach step 1", status: "pending" }, { plan_ref: "Verification", status: "pending" }],
      } } }));
    } else {
      mkdirSync(join(ctx.cwd, "doc/plans"), { recursive: true });
      path = join(ctx.cwd, "doc/plans/probe.md");
      writeFileSync(path, kind === "run-blocked" ? "## Todos\n- [~] 1. Unmet criterion\n"
        : kind === "run-mixed" ? "## Scope\n- [ ] 1. Example only\n\n## Todos\n- [~] 1. Unmet criterion\n- [~] 2. blocked by 1\n- [ ] 3. Independent task\n\n## Final verification wave\n- [ ] F1. Verify delivered work\n"
          : "## Todos\n- [ ] 1. Local hook probe\n");
      writeFileSync(join(ctx.cwd, "doc/boulder.json"), JSON.stringify({ schema_version: 2, works: { probe: { status: "active", session_ids: ["omp:" + id], active_plan: "doc/plans/probe.md" } } }));
    }
    if (!research) {
      mkdirSync(join(ctx.cwd, "doc/super-run"), { recursive: true });
      const plan = kind === "run-native" ? "local://approved-plan.md" : "doc/plans/probe.md";
      writeFileSync(join(ctx.cwd, "doc/super-run/ledger.jsonl"), JSON.stringify({ session_id: id, plan, event: "open" }) + "\n");
    }
    console.log(JSON.stringify({ type: "super_probe_state", kind, path }));
  });
}
