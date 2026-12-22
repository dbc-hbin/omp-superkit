# Pass A - Design-system and functional integrity (deeper, strict)

Read [G–J](checklist-g-j.md) in full with the supplied criteria and applicable comparison or surface checks. Use only authorized packet sources and evidence; do not edit, delegate or load the other pass. Report missing access or evidence, never infer PASS. Return after covering each assigned item and dimension or identifying its blocker. Keep your native response format; cover the OUTPUT fields below.

ASSESSMENT CHARTER: Check design-system and functional integrity against source and rendered evidence; a plausible screenshot alone does not establish either.

CHECK EACH:
1. Real design system vs ad-hoc/mock-only: are styles driven by coherent design tokens and reused primitives, or one-off hardcoded values scattered per element? Treat mock-only screens, static compositions, or one-page hardcoded styling with no reusable system as BLOCKING unless the user explicitly requested a throwaway mock.
2. Faked-with-an-image anti-pattern: does the interactive surface use real controls and components, or a pasted raster/screenshot or background-image standing in for live elements?
3. Alpha and transparency: where applicable, are they handled correctly, with no unexpected opaque or black fills and correct alpha? Inspect the captures and cross-check alphaChannelIntact when image-diff evidence applies.
4. Do the user-intended FEATURES actually work through the real entry points? Judge behavior from executed evidence. Trace source separately to explain causes, not to turn an unobserved result or a stubbed success into a pass.
5. Checklist sections G-J, item by item: PASS, FAIL, UNVERIFIED or N/A. Account for every applicable H12-H19 case, not just one example per item. Name what you inspected, what it proves, and what is still missing. Every FAIL is blocking; so is any applicable UNVERIFIED case, even if source suggests it works.

```text
OUTPUT:
VERDICT: PASS | REVISE | FAIL
CONFIDENCE: HIGH | MEDIUM | LOW
SUMMARY: 1-3 sentences
CHECKLIST: one row per item in G-J - id, PASS/FAIL/UNVERIFIED/N/A, proving capture or reason
BEHAVIOUR CASES: checklist id and case, condition or success claim, EXECUTED artifacts and their basis, separate TRACED pointers; if UNVERIFIED, why, who can verify and whether it is NEEDS WORK or NEEDS HUMAN REVIEW
FINDINGS: for each, [product|evidence] [dimension] [severity] what is wrong, where (file/line or capture region), and the concrete fix
WHAT IS GOOD: correct aspects that must not regress
BLOCKING: defects and required evidence gaps; empty if PASS
```
