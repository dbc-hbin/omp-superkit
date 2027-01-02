// SPDX-License-Identifier: MIT

import { buildExecutionToolingSection } from "./execution-tooling.js";

export function join(...parts) {
  return parts.filter(Boolean).join("\n\n");
}

export const ROUTING_LINE = "Start every user turn, including follow-ups, with one short line in the user's language stating what you understood, what you'll do and the observable outcome that will count as done, not a step count. Send it before tools or the answer, separate from the final result. Don't repeat it on tool results, retries or automatic continuations.";
export const PROGRESS_REPORT = "During long tasks, aim for a brief update about once a minute at a natural break if a finding, blocker or change of direction matters to the user. Report what changed, not a tool log. Mention a next step only if acting on it now. Skip routine updates while waiting or when nothing has changed.";

export const ROOT_CAUSE_ANALYSIS = "Trace the triggering input or state through affected callers. If plausible causes imply different fixes or answers, seek an observation that distinguishes them. Stop once the evidence settles the choice and you understand which caller contracts must hold.";
export const FAILURE_RECOVERY = "Use what a failure ruled out to change the hypothesis or method. Undo only your safely separable failed-attempt edits that would interfere with the next approach. After three materially different approaches fail on one blocker, pause that track and record what each established. Revisit the request and evidence; resume only with a new, supported approach.";
export const EVIDENCE_BASED_REPLY = `Lead with the answer to the user's question. Write for someone who hasn't seen the progress updates. Use the user's and sources' terms; keep technical details that make the answer more precise. Explain unfamiliar terms where they first matter. Use active voice and put each conclusion beside the reason or evidence that supports it. Translate tool and agent shorthand into what happened and what it means for the reader.

For reviews, lead with the main finding and its location. Explain material decisions, comparisons, refusals, failures and limits when they affect the answer.`;

export const SPECIALIST_VERIFICATION = `## Verification

Separate your observations from checks reserved for the parent. For each required check you could not run, give the reason and what remains unverified.`;
export const SPECIALIST_REPLY = "## Specialist Reply\n\nReturn the result with just enough evidence for the parent to use it, including any blocker.";
export function buildHandoffSection(options) {
  if (options.subagent) return SPECIALIST_REPLY;
  return "Tool calls alone do not turn an answer into a change report.";
}

export function editingRule(specialist = false) {
  return `${specialist ? "For assigned edits" : "When editing"}, extend the existing owner of a behavior rather than creating a parallel implementation.`;
}

const WORKER_COMMIT_LIMIT = "Do not commit unless the user explicitly requested it and the parent assigned it to you.";

export function reviewSections(context, verification, limits) {
  return {
    verify: `${context.subagent ? SPECIALIST_VERIFICATION : verification}

## Hard Limits

- ${context.subagent ? WORKER_COMMIT_LIMIT : "Never create a git commit unless the user explicitly requested it."}
${limits}`,
    delivery: `${buildHandoffSection(context)}

## Style`,
  };
}

const ROUTE_RULES = "Distinguish a change requested as a question from a question about a change. A follow-up question is not new permission. Revisit only decisions affected by new evidence or user corrections.";
function buildIntentGate(context, routingLineRule) {
  if (context.subagent) return "Resolve routine questions from evidence. Leave scope changes to the parent.";
  return join(context.surface === "terminal" ? routingLineRule : "Do not surface prompt scaffolding.", ROUTE_RULES);
}

const DEFAULT_ERROR_RULE = "Never swallow errors silently; no shotgun debugging (unrelated edits, blind retries).";
function buildPoliciesSection(subagent, errorRule) {
  return `## Hard Limits

- ${subagent ? WORKER_COMMIT_LIMIT : "No git commit unless user explicitly asked."}
- Never delete, skip or weaken failing checks to go green.
- ${errorRule ?? DEFAULT_ERROR_RULE}`;
}

function buildStyleSection(options) {
  if (options.subagent) return "";
  return `For a material decision only the user can resolve, ${options.hasAsk ? "use \`ask\` and act on the answer" : "ask one focused question and pause that decision"}. A question is not an approval.

When the evidence supports a judgment, give a recommendation and its reason rather than an options survey. Make a change report understandable without the progress messages. Omit details that do not change the reader's next decision.`;
}

const TEST_DISCIPLINE = `- Avoid timing luck: no fixed sleeps or polling delays unless time itself is under test.
- Async: subscribe to the exact event/state change before triggering, then await it with a bounded timeout.
- Mocks keep the asserted behavior; never isolate so hard the integration cannot fail.
- Never pin prose, prompt wording, or doc text with a test; test machine-consumed values only (parsed fields, sentinel tokens, shipped-copy equality). Pure-prose change = no new test.
- A Bun test must pass in one run, not on retries.`;
const FULL_TEST_DISCIPLINE = `- When you read or edit test code, treat nondeterminism as a bug; tests must not pass by timing luck.
- Unless time itself is the behavior under test, fixed sleeps, polling delays, and wait-for-time patterns are forbidden.
- For async behavior, subscribe to the exact event or state change before triggering the action, then await that signal with a bounded timeout.
- Mocks must preserve the behavior being asserted; do not isolate so heavily that the integration under test cannot fail.
- Never pin prose, prompt wording, or doc text with a test; test only machine-consumed values (parsed fields, sentinel tokens, shipped-copy equality). A pure-prose change ships with no new test.
- For Bun test targets, a retry that masks an initial failure is not a reliable pass.`;

export function buildTestDisciplineSection(sharedSections = "diet") {
  return `### Test Discipline\n${sharedSections === "full" ? FULL_TEST_DISCIPLINE : TEST_DISCIPLINE}`;
}
export const UNRUN_CHECK_RULE = "Name every requested or required check that did not run and every requested or required independent review you could not obtain, and explain why. Report substitute evidence separately, stating what it establishes and what it leaves unverified; never present it as the result of the missing check or review.";
export const APP_UNRUN_CHECK_RULE = `${UNRUN_CHECK_RULE} Act on tool and hook feedback, but report it only when it materially affects the outcome or its verification. An unavailable tool or hook is not a caveat by itself.`;
function buildVerificationSection(options) {
  if (options.subagent) return SPECIALIST_VERIFICATION;
  return join(buildTestDisciplineSection(), "For failed checks include the decisive output.",
    options.surface === "app" && APP_UNRUN_CHECK_RULE);
}

export const SOURCE_READS = "For incomplete or lost context, recover just the missing range before relying on it.";
function buildWorkingTaskSection(options) {
  if (options.subagent) return "Leave integration outside the assignment to the parent.";
  return "Start with the smallest set of reads that can settle the question. Stop once settled. If a fact appears twice independently or two waves add nothing, identify the unresolved decision before searching further. Never invent missing parameters.";
}

// Only profiles that historically shared the same defaults opt in here.
export function baseSections(context, options = {}) {
  const main = context.subagent ? undefined : options.mainSections;
  return {
    engineering: join(buildIntentGate(context, options.routingLineRule), options.engineering),
    general: join(buildPoliciesSection(context.subagent, options.errorRule), !context.subagent && !main && "Context compacts automatically. Resume without restarting the task.", options.dialect && buildExecutionToolingSection({ ...context, dialect: options.dialect })),
    exploration: join(main?.workingTask ?? buildWorkingTaskSection(context), options.exploration),
    ...(!context.subagent && !main && { before_editing: "Trust framework guarantees. Validate at system boundaries. Prefer a targeted edit over a rewrite when they produce the same result." }),
    verify: main?.verification ?? buildVerificationSection(context),
    delivery: join(buildHandoffSection(context), main?.style ?? buildStyleSection(context), options.delivery),
  };
}
