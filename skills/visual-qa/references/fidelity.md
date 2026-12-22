# Step 5 - Reference-fidelity mode (when the task has a concrete visual target)

Run this step IN ADDITION to Steps 1-4 when the original user task has a concrete visual target: "clone this site", "move this Figma design to code", "rebuild this screen", "make it look exactly like X", or "build this Imagen/Stitch/generated mockup and overview". For these tasks the normal dual-oracle is necessary but NOT sufficient. Obtain both additional assessments below on the applicable reference-fidelity matrix. Repairs remain subject to Step 4's shared bound; neither this step nor an oracle restarts it.

1. Pixel-perfect design-compare assessment (visual oracle). Assign a compatible worker with image inspection and comparison capabilities and explicit no-edit scope. It must crop/zoom BOTH the reference (target / Figma export / source-site screenshot / generated page snapshot) and the ACTUAL screenshot into matching regions and inspect header, nav, each card, spacing, type ramp and color tokens. It also compares overview text or annotations against rendered content and DOM text. Anchor claims with the bundled tool:

```
node "$SKILL_DIR/scripts/visual-qa.mjs" image-diff <reference.png> <actual.png>
```

   It judges whether layout geometry, spacing, design tokens (color, type, radius, shadow), and the design itself are identical to the target, region by region. Anything off by more than rounding is a finding. If this track also requires explicit pixel-exact parity, give the visual oracle the same Step 2 verdict criteria supplied to Pass B and apply them instead of rounding tolerance.

2. Code-level design-system fidelity (code oracle). Dispatch the native `reviewer` through the live task shape using the [native dispatch procedure](../../run-parallel-work-batch/references/native-dispatch.md#2-fan-out). On a batch host, put the role in its `tasks[]` entry; on a single-item host, use only the advertised single-item contract. If that route cannot provide the required independent code review, record the oracle as incomplete; a missing required assessment blocks reference-fidelity completion.

   Its charter is code-diff bugs that violate the stated source/token/DOM/layer fidelity contract: inspect the current diff, consumers and reference artifacts, and report concrete regressions such as a pasted-image substitute or a hierarchy that cannot implement the target. General aesthetic judgments belong to the visual oracle. Both return assessments with concrete blockers and inspected evidence. The parent preserves each raw response, including the code reviewer's native format, and normalizes supported findings into [the review schema](verdict-schema.json); neither oracle must emit that custom schema. Missing evidence or coverage blocks completion.

Reference-fidelity completion requires BOTH the pixel-compare and code-level design-system fidelity assessments to confirm that the layer structure, design system and design match the target on the same revision. If either fails and the shared repair bound remains open, repair the supported gaps and obtain both assessments on the resulting revision. At the bound, stop and report unmet fidelity and residual evidence; do not retry or claim completion. Visual-only or code-only evidence cannot establish reference-fidelity completion.
