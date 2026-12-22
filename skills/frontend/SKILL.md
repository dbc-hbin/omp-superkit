---
name: frontend
description: "Builds, styles, and polishes web and native UI, HTML/CSS/SVG reports, figures and diagrams, slides, and print artifacts. Use for rendered UI, styling, layout, animation, UI state or flows, and visual-quality work; not for pure logic or plain-prose reports."
disable-model-invocation: true
---

# Frontend

Use for rendered design, implementation, polish, mockups, accessibility, SEO and frontend performance. Skip pure logic, backend, CLI and plain prose without a visual surface.

Before UI work, name the applicable references and why, then read only those. Batch independent reads and reuse current copies across phases. Resolve links from their containing file with `read` (here: `skill://frontend/<relative-path>`); cross-skill names load skills, not shell commands. Set `FRONTEND_DIR` to the observed absolute directory of this SKILL.md before bundled scripts. Use local references, not disabled design skills or embedded third-party agents.

## Phase 0 — Route (before any UI work)

Confirm the actual surface. Read [runtime](references/runtime.md) before browser setup, delegation, image generation or audits. Use `skill://browser` for native Eval web work and the native Eval `computer` contract for desktop work.

**Before editing existing UI**, apply [Visual QA's pre-change baseline and parity rules](../visual-qa/SKILL.md#pre-change-baseline-for-existing-ui). Inspect styled siblings, rendered evidence and any existing gap ledger.

- SwiftUI/AppKit/UIKit or Android Compose/Views/mixed hosting: use the [native workflow](references/native/workflow.md) and its platform reference. For Apple Liquid Glass add `references/native/apple-liquid-glass.md`. Use native styles and real app proof, not browser mockups or web gates. React Native and Flutter keep their toolkits.
- **Web UI and web design systems:** follow [web delivery and WCAG 2.2 AA evidence](references/web-delivery.md). For any web code change including static HTML/CSS, also read [craft floors](references/perfection/craft-floor.md) and [detect](references/perfection/detect.md). Apply floors on the render and run the default scan before visual QA.
- Self-contained HTML chart, table or diagram via `skill://visualize`: use its browser/file contract. No DESIGN.md creation, Lighthouse or design research unless requested or project-required. Keep build, lint, accessibility, behavior, explicit references and rendered QA. This exception never covers product UI.

## Design System and Component Workflow

**Ordinary existing UI, no new direction:** skip the design router and research. Preserve current taste, tools, tokens and patterns. Check root, docs/ and src/ for DESIGN.md, design-system.md or design-tokens.md. Read the full existing design contract and the components that govern the change. Never bypass tokens with ad hoc values. Update the contract before introducing tokens, primitives, states, motion rules, accessibility constraints, debt or fidelity requirements; document new shared decisions in project conventions. Without a system, copy nearby patterns. Missing docs alone never require extraction or a showcase. Ask about extraction only for explicit system/high-craft work or genuinely needed new shared primitives.

**Greenfield, new direction or redesign, named style/brand, explicit system/high craft, image-first implementation or concrete visual target:** start with the [design router](references/design/README.md) and [visual contract](references/visual-contract.md). Enforce the scoped DESIGN.md and showcase gates before product code. For concrete targets or explicit fidelity requests use reference-fidelity QA, including copy, structure and responsive intent. Respect native and simple-artifact exceptions above.

- New screen or flow, redesign or design-system creation/rework: before the brief run [grounding](references/design/grounding.md). Read guideline sources fully, define ideal outcomes per persona step and log every gap in DESIGN.md §9 or the change description. Close each with before/after evidence and a proving check.
- Before choosing a new direction or redesigning, or for “remove AI slop”, use [anti-slop review](references/design/anti-slop.md). For existing polish apply only relevant checks; behavior alone isn't a redesign. Preserve identity, inputs, data and copy. Require evidence for claims and information-bearing structure. Prioritize hierarchy, readable data and the main action over unrequested effects.
- Changed user-visible read, write, precondition, saved/restored state or multi-step flow on any platform: follow [state and flow](references/perfection/state-and-flow.md) **before code**. Table every reachable outcome and transition, including what persists or clears. Separate pending, failed and confirmed empty. Use the existing brief or change description if DESIGN.md isn't the contract. Static copy, color or spacing alone needs rendered QA, not a table.

## Add only matching mechanics

- App shell, scrolling, containment or broken layout: [layout](references/design/layout-skill.md); add [Style Gallery](references/design/stylegallery.md) only for unresolved spatial choices. PDF, print, paginated decks or page-break defects: [paged media](references/design/print-paged-media.md).
- Controls, gestures, transitions or state feedback: [interaction](references/design/interaction-skill.md). Hero atmosphere, reveals, scroll storytelling or decorative effects: [ambience](references/design/ambience-skill.md), including retrofit checks. Keep the motion stack, reduced-motion and runtime checks. Animate only transform, opacity or filter, never layout. Favor task feedback over competing motion. Use SVG icons, no emoji.
- Consult [component catalogs](references/design/component-catalogs.md) only for a missing project pattern or named registry. Read borrowed mechanisms (beui.dev, React Bits) before adapting, never vendor them.
- Browser/webview Apple Liquid Glass: `references/web/liquid-glass.md`, not Soft. Tailwind config/tokens, shadcn components/registries or Starlight themes/layouts: applicable sections of `references/web/stack-guidance.md` only.

## Specialized deliverables

- Explicit high-craft implementation or high-craft audit: load design and [perfection](references/perfection/README.md) together. Run Lighthouse only for explicit web performance/audit work or code subject to a project audit gate; both require perfection. Before any React audit add [React performance](references/perfection/react-perf-tooling.md). Audit the production build in real Chrome with an installed Node API or Playwright runner, never Lighthouse CLI. Record prerequisites, mobile and desktop medians (3–5 runs), diagnose from JSON; missing runner means unverified. Never flatten material, hide content or cut behavior for scores or deadlines.
- Image only: [web](references/design/imagegen-frontend-web.md), [mobile](references/design/imagegen-frontend-mobile.md) or [brand board](references/design/imagegen-brandkit.md), plus a named brand via the [index](references/design/_INDEX.md); no code. Stitch or DESIGN.md export adds [Stitch](references/design/stitch-skill.md). Shipped-product research: [Lazyweb](references/design/lazyweb.md) and index shortlist.
- Style, palette, type, chart, landing, UX or stack lookup or keyword-generated system: [UI/UX database](references/ui-ux-db/README.md). Run Python with `-B` from the user's project; `--persist` writes there. Research doesn't replace the design contract.
- Designpowers, persona study, heuristic critique, design debt, handoff or synthetic user test: design router plus [Designpowers](references/designpowers/README.md) and the selected lane. Creating DESIGN.md alone doesn't trigger it. Record findings in the existing artifact, never substitute for planning, execution, QA or review.

## Visual QA handoff

Finish every requested behavior without placeholders. Run `skill://visual-qa` on the actual render, including static edits. Pass the target, affected surfaces including shared consumers, intent, design or fidelity reference, matched before captures and web scan evidence. Note static-only scope or supply the table, expected transitions, preserve/clear assertions and authorized data and steps for [behavior evidence H12–H19](skill://visual-qa/references/behaviour-evidence.md).

Keep the applicable capture matrix, accessibility and behavior checks, approval boundaries and independent dual-oracle gate on fresh evidence. Source tracing isn't visual proof. Report blocked applicable cases UNVERIFIED with reasons; N/A only when inapplicable. For significant work pass consequential decisions, evidence and unresolved debt to `skill://review-work`, not instead of visual QA.

[Sources and licenses](ATTRIBUTION.md).
