---
name: arena
description: "Use for an explicit Arena request or when a design or review calls for combining independent candidates. Cross-judge the candidates and verify one combined deliverable. Do not use for ranking alone."
disable-model-invocation: true
---

# Arena

Use Arena for `/skill:arena`, an explicit "arena this", requested synthesis of independent candidates, or alternatives required by [architecture](../design-code-architecture/SKILL.md) or [change-impact review](../assess-change-impact/SKILL.md). Ranking alone or a question about Arena doesn't activate it. Read and apply directly without replaying commands or switching modes.

Respect the caller's scope. For review, cross-judge complete independent reports on the same change and merge supported findings and useful checks, not patches. For design only, validate the combined design against traced callers and the failure case without implementing it. Isolate authorized implementations. Arena grants no tools, paid models, data sharing or permission to apply results.

Before launching anything, track Frame, Fan out, Cross-judge, Pick, Graft, and Verify in the current native tracker if available.

## Phase A: Frame

1. Define the candidate artifact. Use [the shared comparison setup](../compare-approaches/SKILL.md#prototype-bakeoff) for comparable inputs, permissions and isolation.
2. Freeze **three to six concrete, gradeable criteria**, missing-candidate and tie rules before dispatch or grading supplied artifacts. Withhold the picker's rubric from candidates.
3. Plan three runners when permitted. Use configured native OMP roles and exact available model IDs only when the live schema and authorization allow. Don't guess IDs or change settings. Prefer different families for judgment. Models may repeat for generation. Add seats only for distinct design directions and record unavailable seats.
4. Assign separate owned outputs. Use host-approved isolated checkouts for independent edits. Keep artifacts outside the product tree unless separately authorized.

## Phase B: Fan out

Collect supplied independent artifacts instead of launching candidates when asked to synthesize those. Otherwise use the [native dispatch procedure](../run-parallel-work-batch/references/native-dispatch.md#2-fan-out). When advertised, make one native `task` call with all independently ready candidates in `tasks[]`. Otherwise use only the advertised single-item contract. Give each the same brief, exact paths and revision or identity of approved grounding, and a separate output path. Require the artifact and a short rationale including rejected alternatives.

Wait for terminal results. Record dropouts and invalid artifacts. Proceed only with at least two comparable independent candidates and if the frozen rule permits. Never simulate candidates or label serial work parallel.

## Phase C: Cross-judge

After candidates finish, select one fresh read-only native judge or task role. Verify its authorized model has a different vendor than the parent's. If unavailable or unverifiable, mark Phase C skipped and say why. Same-vendor, unknown-vendor and self-reviews don't qualify.

Send all usable artifacts in full and the frozen rubric, not the parent's pick. Request scores per criterion keyed by path or label, a proposed base and strengths to graft. The parent may read concurrently but must consider the terminal result before picking.

## Phase D: Pick a base

Read every usable candidate in full. Score each criterion and compare with any cross-judge verdict. Resolve disagreements against both rationales and the rubric, not by voting. Choose an extensible base that preserves invariants. Break close ties with [the cleaner boundary or smaller API](../superstack/references/principles/prefer-smallest-complete-change.md). If no base is defensible, report an inconclusive comparison.

## Phase E: Graft

Revisit each loser. Take only supported improvements that fit the base, usually one or two per candidate, and [integrate them into the design](../superstack/references/principles/redesign-from-first-principles.md) rather than pasting. On convergence, record consensus and skip grafts. If the brief can't distinguish divergent designs, identify the Phase A gap and reframe instead of averaging. New batches require authorization.

## Phase F: Verify

Apply [Verify at the real consumer](../superstack/references/principles/verify-at-real-consumer.md) to the synthesis and graft interactions. Candidate checks don't prove the result. For bad grafts or missed candidate solutions, repeat Phase E with existing artifacts and verify again. For a faulty brief or rubric, reframe Phase A and rerun in fresh isolated outputs only if authorized. Report unresolved failures as unverified and name the gap.

## Outputs

One synthesized artifact and a short note naming the base and why, the cross-judge verdict or reason it was skipped, grafts and source candidates, rejections, convergence or dropouts, and the final verification result.

Source: [pstack Arena at `c3fd8951`](https://github.com/backnotprop/pstack/blob/c3fd8951cf011a176f0885005688110bc66e4f8d/skills/arena/SKILL.md). [Attribution and license](../superstack/ATTRIBUTION.md#standalone-pstack-catalog).
