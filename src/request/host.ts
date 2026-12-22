export interface HostPrompt {
  blocks: string[];
  originalBehavior: string;
}

export const PRESET_OPENING = /<omp-model-preset>/;
export const PRESET_REGION = /<omp-model-preset>([\s\S]*?)<\/omp-model-preset>/g;
const NATIVE_ROLE_INTRO = "You are omp's trusted coding assistant.\n\n";

export function nativeFallbackBehavior(originalBehavior: string): string {
  return originalBehavior.startsWith(NATIVE_ROLE_INTRO)
    ? originalBehavior.slice(NATIVE_ROLE_INTRO.length)
    : originalBehavior;
}

export const taskWorkerSelection = "Within host permissions and scheduling, use `scout` for cited read-only research (code, docs, web); weigh trade-offs and recommend yourself. Prefer `sonic` for fixed extraction or mechanical edits with settled steps. Omit `agent` only for reasoning or implementation without a matching specialist, or when that role is unavailable. Batch independent roles in `tasks[]` if supported.";

/** Adapt known upstream routing rules, not task permissions or model assignments. */
export function adaptResearchRouting(text: string, workerSelectionInSystem = false): string {
  // Role selection supplements native task inputs and advertised agent contracts.
  const routing = (workerSelectionInSystem ? "" : taskWorkerSelection + "\n")
    + "Keep simple lookups inline and dependent investigation and edits together. Respect role, output, tool and model contracts. Specify no edits for advice or planning."
    + "\n- `scout`: Bound the question; for external research specify versions and require primary links."
    + "\n- `sonic`: Supply authoritative inputs, numbered must-do steps, allowed write scope, forbidden deviations and concrete success criteria. Return exceptions with evidence; no guessing, diagnosis, design or assumed helpers."
    + "\n- `reviewer`: Only bugs introduced by the diff, not design, implementation or runtime QA. Supply the diff, affected contracts and existing QA evidence. Preserve native findings and verdict."
    + "\n- `security-reviewer`: Supply the scope and trust boundaries. Require evidence from input through controls to sink and coverage gaps. No edits, attack execution or network calls."
    + "\n\n`solutionSpace` describes open decisions, not volume or tier. For unresolved trade-offs stop affected edits; return evidence, alternatives and distinguishing checks. The parent decides or assigns reasoning under approved model/effort controls. Give goal and constraints; request evidence, counterexamples, rejected alternatives and one recommendation without prescribing it. Ask the user for missing authorization."
    + "\n\nVerify child evidence against acceptance criteria. Separate open questions, reroute blockers and avoid duplicate searches. Wait for consultation before acting on that decision.";
  return text
    .replaceAll("Read-only research MUST use `scout` only when files unknown.", routing)
    .replaceAll("Map unknown code via `task`, not reading file after file yourself.", routing)
    .replaceAll("Delegation preferred. Once design settles, SHOULD fan substantial work to `task`; multi-file changes, refactors, features, tests, investigations strong candidates. Judge small single-file/interactive work.", "Delegate substantial independent tracks when parallel execution helps the task finish sooner; keep focused work and reasoning that depends on the parent's accumulated context with the parent.");
}

/** Replace only the known default template; custom prompts and agent blocks remain owned by their authors. */
export function replaceHostBehavior(blocks: string[], behavior: string): HostPrompt | undefined {
  const base = blocks[0];
  if (!base || PRESET_OPENING.test(base)) return undefined;
  const heading = /\n([§⁂]) Role\n/.exec(base);
  // OMP 18.20 removed the Role heading from its default template. Recognize
  // that exact native opening, not arbitrary custom text before Runtime.
  const headerless = base.startsWith(`${NATIVE_ROLE_INTRO}# Engineering\n`);
  if (!heading && !headerless) return undefined;
  const role = heading?.index ?? 0;
  const marker = heading?.[1] ?? "⁂";
  const runtime = base.indexOf(`\n${marker} Runtime\n`, role);
  const policy = base.indexOf(`\n${marker} Tool Policy\n`, runtime);
  const workflow = base.indexOf(`\n${marker} Workflow\n`, policy);
  if (runtime <= role || policy <= runtime || workflow <= policy) return undefined;
  // Preserve native defaults here so unsupported-model fallback can restore them.
  // Model-specific behavioral projection happens after this replacement.
  const roleBodyStart = heading ? role + heading[0].length : 0;
  const originalBehavior = base.slice(roleBodyStart, runtime);
  const host = base.slice(0, roleBodyStart) + behavior + "\n" + base.slice(runtime);
  return { blocks: [host, ...blocks.slice(1)], originalBehavior };
}
