# Step 4 - Synthesize one verdict

When normalizing a review, retain each blocker in `reviews[].blocking` with its `reason`, `verifier` and `resolution`, even if it isn't a checklist item. A confirmed defect needs `NEEDS WORK`; a missing check that only the device owner can run needs `NEEDS HUMAN REVIEW`. `REVISE` alone does not distinguish them. The final verdict considers these blockers even when the merge omitted one from `mustFix`.

Consider all applicable independent assessments, including the source review in Step 5 when required. Keep source findings distinct from rendered observations. Merge the evidence into one row per checklist item and report the verdict for each required page/state and each non-checklist dimension. For H12-H19 retain the separate cases under each applicable item. If any case fails, the item is FAIL; otherwise, if any is UNVERIFIED, the item is UNVERIFIED; otherwise all applicable cases must pass. Record outstanding checks on the affected checklist item, page/state or dimension, with the reason, who can verify, and whether the evidence can be obtained here; do not leave them only in the completion-gate summary. A known defect remains FAIL even when proof for another required check or capture is still missing; retain both. For each FAIL, state what is wrong, where, and how to fix it. Call out what is genuinely good.

Use `prerequisites` for outstanding external requirements not already represented as verification gaps, such as approval from the owner of a required device. Do not list prerequisites that are already satisfied. The completion-gate gaps summarize the outstanding requirements; they do not replace the recorded gaps or prerequisites.

- **NEEDS WORK**: an open defect or required evidence that can still be obtained in this authorized environment. Run the missing cases or report them at the existing repair bound; a skipped case or exhausted round does not become a human-only prerequisite.
- **NEEDS HUMAN REVIEW**: only required gaps that this environment cannot resolve (for example, an unavailable account, device, required approval or product decision). State the condition, why it is blocked and the person or role that can verify it. If both kinds remain, the aggregate verdict is NEEDS WORK and still names the human-only gaps.
- **GOOD**: the only verdict when the completion gate below is satisfied and no required gap, defect or prerequisite remains. User acceptance of a limitation does not replace execution or turn UNVERIFIED into PASS.

### Completion gate - bounded loop on fresh evidence

This is a hard stop rule, not a guideline. The UI is NOT done until ALL applicable conditions hold on the SAME current build:

- Both applicable independent reviewer assessments support the parent's normalized PASS with no blocking findings and complete coverage (both are required when the surface is rendered and the capability exists). Any required Step 5 assessments also support completion.
- Both reviewers judged the complete FRESH applicable capture set from Step 2 - no stale artifacts, no skipped pages.
- Every applicable state/flow case has executed evidence supporting PASS; tracing, a stubbed success or a missing required capture cannot satisfy the gate.
- Every CJK and layout defect is resolved in the rendered output, not merely noted; taste-only suggestions do not trigger this gate.

Allow at most 3 repair/review rounds across this entire visual gate, including Step 5, or stop earlier at an enclosing workflow's checkpoint/repair bound. `[product]` defects require source fixes and fresh reviewers; `[evidence]` defects require capture repair without touching product code. At the bound, report the applicable verdict with residual findings and capability gaps. A new step or oracle does not reset the bound; never self-certify a silent PASS.

Validate the parent's synthesized verdict against `skill://visual-qa/references/final-verdict-schema.json`, resolving its draft-07 schema references against the files in the same directory; the evidence CLI computes pixels and terminal widths, not verdicts.

```markdown
# Visual QA - Verdict: GOOD | NEEDS WORK | NEEDS HUMAN REVIEW

Captured: {actual applicable matrix and coverage}, bound to {build/input identity}. Pages/states: {ids}. Required blocked rows: {rows or none}.
Ran on: {real client build, test or real backend/data and any injected conditions}. State cases: {executed/unverified case IDs, or why not applicable}.
Reviews: {applicable independent assessments, including any required source review; findings and evidence or gaps}.
Page/state verdicts: {each required page/state, verdict, capture paths and outstanding checks}.

| Item | Verdict | Capture | Finding |
|---|---|---|---|
| A1 ... J2 | PASS / FAIL / UNVERIFIED / N/A | path#region, or missing proof | [product|evidence] what, where, fix; or reason for UNVERIFIED/N/A |

| Dimension | Pass | Verdict | Evidence |
|---|---|---|---|
| Design system real vs faked | A | PASS / FAIL / UNVERIFIED / N/A | ... |
| Features work | A | PASS / FAIL / UNVERIFIED / N/A | EXECUTED cases; TRACED separately |
| Alpha / transparency | A+B | PASS / FAIL / UNVERIFIED / N/A | ... |
| Visual fidelity to reference | B | PASS / FAIL / UNVERIFIED / N/A | ... |
| CJK precision | B | PASS / FAIL / UNVERIFIED / N/A | ... |

## Must fix
[Blocking items, each with location and fix, in priority order]

## Not verified
[Each checklist item/case, page/state or dimension still missing proof, even when it also has a confirmed failure. State why, who can verify it, and NEEDS WORK or NEEDS HUMAN REVIEW. Keep source traces separate.]

## Good, keep it
[Correct aspects that must not regress]

## Completion gate
[Satisfied, or the exact remaining gaps and who accepted them]
```
