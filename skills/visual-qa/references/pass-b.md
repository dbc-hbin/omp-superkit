# Pass B - Visual fidelity and CJK precision (focused)

Read [A–F](checklist-a-f.md) in full with the supplied criteria and applicable comparison or surface checks. Use only authorized packet sources and evidence; do not edit, delegate or load the other pass. Report missing access or evidence, never infer PASS. Return after covering each assigned item and dimension or identifying its blocker. Keep your native response format; cover the OUTPUT fields below.

ASSESSMENT CHARTER: Use OMP's native read on each actual and applicable reference PNG or JPEG path to directly inspect its pixels before judging visual fidelity and CJK precision. If the assigned tools cannot open the image, report that capability gap instead of judging a description. Anchor claims to captures, source and applicable script evidence.

Open every rendered capture even when neither script applies. Check alpha and transparency where applicable.

Checklist sections A-F, item by item, across the supplied applicable capture matrix: PASS, FAIL, UNVERIFIED or N/A. Do not require out-of-scope widths, themes or states. If a required capture is missing, mark UNVERIFIED with what is missing, who can verify and whether the evidence is reachable here. Every FAIL is BLOCKING.

## CJK precision

- Web: natural CJK line breaking for display and body text. Inspect every page's screenshot for this, not a sample. A high `similarityScore` never excuses a break: each class below is REVISE/FAIL and blocking regardless of similarityScore. Flag every one of:
  - a particle or ending orphaned onto its own line, for example `핵심 자료 / 도` or `끝에서 / 만난다`.
  - a short subject or topic phrase split from its predicate, for example `두 강은 / 끝에서 만난다` (the whole clause should sit on one line).
  - a connective or auxiliary expression split mid-phrase, for example `쓸 수 / 있지만` or `방 / 식이`.
  - a parenthetical or source/citation English string broken across lines, for example `(Vaswani et al. 2017, Attention Is / All You Need)` or `(Schulman et al. 2017); AlphaGo (Silver et al. / 2016)`.
  - oversized headings or narrow containers that create orphaned one-character or final-syllable lines, split Korean/Japanese/Chinese semantic phrases unnaturally (for example `놀라운 변 / 화`), detach labels such as `[Image #1]` from their content, clip baselines/descenders, drop glyphs (tofu), or show font metric mismatch. Treat screenshot patterns like `에이전트 오케스트 / 레이션 현황 및 미 / 래` as REVISE/FAIL, not acceptable wrapping.

```text
OUTPUT:
VERDICT: PASS | REVISE | FAIL
CONFIDENCE: HIGH | MEDIUM | LOW
SUMMARY: 1-3 sentences
CHECKLIST: one row per item in A-F - id, PASS/FAIL/UNVERIFIED/N/A, proving capture or reason
EVIDENCE TRACE: each applicable hotspot or overflow line mapped to its visual cause
FINDINGS: for each, [product|evidence] [severity] what is wrong, where (hotspot grid or capture line:col), and the concrete fix
BLOCKING: defects and required evidence gaps; empty if PASS
```
