---
name: frontend
description: "Builds, styles, and polishes web and native UI, HTML/CSS/SVG reports, figures and diagrams, slides, and print artifacts. Use for rendered UI, styling, layout, animation, UI state or flows, and visual-quality work; not for pure logic or plain-prose reports."
disable-model-invocation: true
---

# Frontend

Resolve relative reference paths from this skill's directory, not the project working directory; use `skill://frontend/<relative-path>` with `read`. Cross-skill reads use `skill://<name>`. Workflow labels such as `/visual-qa` name skills to load, not shell commands or guaranteed slash-command APIs.

This file is a router, not a rulebook. The rules live in four rulesets under `references/`, and reading them is the work, not the preamble to it. Before touching any file, name the references the request routes to and the one reason each is needed, then read exactly those. Declaring the set first is what makes the choice reviewable: a reference you never named is one you decided to skip, and a reference you named but never opened is a gap you still owe. Freestyling past the routed set produces the generic AI-slop output this skill exists to prevent.

**Match the design ambition to the brief.** Ordinary dashboards, admin tools, and reports prioritize useful hierarchy, readable data, and a clear main action. Small edits follow styled sibling components and the minimum relevant references. Expressive material, atmosphere, and high-craft exploration belong to briefs that request them or references that require them; the design references' premium/flatness guidance does not impose that ambition on ordinary work. Protect the requested visual quality alongside behavior and accessibility.

**Simple chart, table or diagram artifacts.** A self-contained HTML artifact delivered
through `skill://visualize` follows that skill's actual browser/file contract. This route
is exempt from creating `DESIGN.md`, Lighthouse and design research lanes unless the user
explicitly requests them or the project requires them. It still follows applicable build
rules, rendered-page quality lint, accessibility and behavior checks,
and actual visual QA. This exception scopes the design-system workflow and routing below;
it does not exempt product UI or weaken an explicit reference or project audit gate.

## OMP runtime and platform boundary

This port owns its design knowledge locally; never route to disabled design-family skills. Confirm the actual surface before web gates: native SwiftUI/AppKit/UIKit or Android Compose/Views/mixed hosting goes to `references/native/workflow.md` and its platform reference. Native work uses existing native styles and actual app verification, not CSS tokens, DOM, Lighthouse or browser mockups as app proof. Web/React Native/Flutter retain their own toolkits.

The state-and-flow brief and visual QA handoff below apply to changed behavior on the real surface, including native UI. They do not bring web-only design, build or audit requirements into a native project.

Read `references/runtime.md` before setting up or delegating browser work, image generation, or audits. Consult `references/design/component-catalogs.md` only if the project has no suitable pattern or the request names a registry. Embedded third-party files are reference material, not callable skills or agent types.

## Phase 0 — Route (before any UI work)

| Request involves… | Read |
|---|---|
| Greenfield UI, an explicit design-system/high-craft request, or a concrete visual reference | `references/design/README.md` FIRST. It scopes the design-system, research, image/reference, and showcase gates to the requested level of craft, then routes to the taste and brand references below. |
| Ordinary UI implementation or styling in an existing project | `references/design/README.md` for the smallest applicable routing guidance; infer taste, tokens, and patterns from the existing UI and preserve them unless the user asks for a new direction. |
| Spatial structure: app shells, scroll ownership, or a layout that breaks | ALSO `references/design/layout-skill.md`. Consult `references/design/stylegallery.md` if a spatial decision remains unresolved. |
| Paged output — a PDF report, a print stylesheet, a headless-Chrome print pipeline, an HTML deck printed to paper, or any "why is this page half empty" break defect | ALSO `references/design/print-paged-media.md` for the page box, the fragmentation properties, the atomic-block set, and the keep-together side effect that strands a block on a near-empty page. It adds no visual direction and stacks on the routed style skill. |
| Interaction or motion work: animated controls, transitions, gestures, or state feedback | ALSO `references/design/interaction-skill.md`. Follow existing project patterns first. Consult beui.dev or another applicable catalog only when you need an external pattern. |
| Hero atmosphere, typographic reveals, scroll storytelling, or decorative surface effects | ALSO `references/design/ambience-skill.md`. Follow the project’s motion and accessibility rules. Consult React Bits only when you need an external pattern. |
| Apple Liquid Glass on a web surface, including a browser or webview UI | ALSO `references/web/liquid-glass.md` for refraction, fallback, and browser verification. Do not use the Soft style as an Apple Liquid Glass substitute. |
| Adopting, styling, or reviewing Apple Liquid Glass in a native Apple app | ALSO `references/native/apple-liquid-glass.md` with the native workflow and Apple platform reference. Skip web effects and web QA. |
| Editing Tailwind configuration or tokens, shadcn components or registries, or Starlight theme or layout in a project using that stack | ALSO `references/web/stack-guidance.md`. Read only its applicable sections. Do not install a framework just because the guide mentions it. |
| An explicit performance/audit request, OR writing code where the project already has an audit gate | ALSO `references/perfection/README.md`. Lighthouse guidance is conditional on that audit scope and uses real Playwright Chromium (never the `lighthouse` CLI); ordinary implementation still retains accessibility and behavior checks. |
| Writing or modifying web frontend code (HTML/CSS/JSX/Vue/Svelte/Astro) | ALSO `references/perfection/craft-floor.md` (computed-value floors for browser surfaces, type and spacing) and `references/perfection/detect.md` (the rendered-page lint run before `/visual-qa`). Native surfaces skip both. |
| A new screen or flow, a redesign ("this looks bad", "make it better"), or design-system creation or rework | ALSO `references/design/grounding.md` FIRST: guideline source read in full, ideal state, gap ledger (see "Ground, build floors, detect and WCAG" below). |
| New visual direction, redesign, or "remove AI slop" / "make this less generic" | ALSO [product-grounded anti-slop review](references/design/anti-slop.md): choose the surface's purpose, inspect evidence, preserve product identity and content, then make scoped corrections. Existing-UI polish applies only relevant checks; behavior-only edits do not trigger a redesign. |
| A change to a user-visible read, write, precondition, saved or restored state, or multi-step flow | ALSO `references/perfection/state-and-flow.md` before implementing the changed path. Write the scoped state table below. Copy, color or spacing alone still needs rendered QA, not a state table. |
| Looking up a concrete style, palette, font pairing, chart type, landing structure, or UX guideline — or generating a design system from keywords | `references/ui-ux-db/README.md`. A searchable CSV database with a CLI: a lookup tool, not a posture. `design` stays the source of truth for taste and the `DESIGN.md` contract. |
| Designpowers requested, or the task specifically needs a persona study, heuristic critique, design-debt record, handoff, or synthetic user test | `references/designpowers/README.md` and the lane for that deliverable. Creating or updating `DESIGN.md` does not activate Designpowers by itself. |

**For explicit high-craft implementation or audit work, design + perfection load together.** Ordinary UI work follows the existing project's tools and visual language without inventing an audit or research program.

Apply the [anti-slop procedure](references/design/anti-slop.md) when routed. Structural decoration must carry information, and product claims need evidence. Preserve required inputs, data, copy and the explicit reference or established design language; a common font, palette or component is not inherently a defect.

## State-and-flow brief

Before changing a stateful path, describe the expected behavior with one row per reachable state or transition outcome on that path. Include the deciding fact, what the user sees, the next action, requests or effects, what must not show or run, and what ends the state. For each affected transition, name what stays (such as input, selection, focus or scroll) and what clears. Follow `references/perfection/state-and-flow.md` for the table and the applicable cases, including pending and failed reads separately from a confirmed empty result. Keep it beside the screen in `DESIGN.md` section 5 if it is already the implementation contract, or in the change description or existing implementation brief otherwise. Do not create `DESIGN.md` or broaden the design scope just to record the table.

Before editing existing UI, apply [Visual QA's pre-change baseline and parity rules](../visual-qa/SKILL.md#pre-change-baseline-for-existing-ui). Static changes still need rendered QA, not unrelated state or flow cases.

## Ground, build floors, detect and WCAG

Set `FRONTEND_DIR` to the observed absolute directory containing this `SKILL.md` (resolve `skill://frontend` with `read`) before running any bundled script; OMP does not set it.

**Ground (new screen or flow, redesign, design-system work).** Run `references/design/grounding.md` before the brief: it reads the platform and domain guideline sources in full, writes a checkable ideal state per persona journey step, and records every gap in a ledger (`DESIGN.md` section 9, or the change description when there is no `DESIGN.md`). The brief and the build close ledger rows; a small change reads the ledger when one exists.

**Build floors (web code).** Apply `references/perfection/craft-floor.md` on the render, not the source. Its floors hold; explicit references, the brief's chosen style route, or established project design language can set overridable defaults.
- *State-stable controls.* A control keeps one box in every state: label, icon and spinner swap inside slots that exist in all states (a min-width sized to the longest label, a spinner overlaying the hidden label), so width, height and padding never change when the state does.
- *Pointer targets.* At least 24x24 CSS px for pointer-only layouts (WCAG 2.5.8) in addition to the touch rule.

**Lint before visual QA.** Once the page renders, run the [default web scan](references/perfection/detect.md#default-web-scan) for contrast, legibility, images, runtime errors, clipping, overlap, reflow and declared design tokens, then perform `/visual-qa`. Choose fonts, palettes, decoration and copy from the brief and existing design language; their popularity or style alone is not a lint failure.

**WCAG 2.2 AA result.** Every web UI or design-system deliverable states it as a table (PR body, change description, or reply), one row per item, PASS / FAIL / N/A with evidence from the real browser: contrast (1.4.3, 1.4.11: text 4.5:1, large 3:1, icons and control edges 3:1, both themes, placeholders included); focus (2.4.7, 2.4.11: every ring visible, none entirely hidden by a sticky bar or overlay); target size (2.5.8); keyboard (2.1.1, 2.1.2: every action reachable, no trap); reflow and text spacing (1.4.10, 1.4.12: no sideways scroll at 320 CSS px except two-dimensional content; nothing clips with WCAG text-spacing overrides); dragging, authentication, help and redundant entry (2.5.7, 3.3.8, 3.2.6, 3.3.7, N/A when absent); state-stable controls (`getBoundingClientRect()` equal across states). A FAIL is fixed, or recorded as accepted debt in `DESIGN.md` section 8 with the user's sign-off. On the grounded path, close the gap ledger row by row, each with its before/after pair and proving check.

## Design System and Component Workflow

Except for the simple-artifact and native routes above, every implementation must
choose one of these branches before UI code changes.

1. **Concrete visual reference:** the user supplied a reference — treat it as the visual contract, then handle it by kind:
   - **Static visual reference** (screenshot, generated mockup, Stitch/Imagen output, Figma export, overview, or annotated packet): load `references/design/image-to-code-skill.md` plus the relevant design/perfection files, extract the reference's exact tokens, layout geometry, copy, spacing, states, and responsive intent into `DESIGN.md`, then implement reusable primitives against that contract.
   - **Live site or URL reference** (the user names a site to clone or gives a URL): load `references/design/clone-from-url.md`. Drive a real browser and extract the runtime truth via `getComputedStyle` — tokens, layout geometry, default/hover/focus/active states, transitions and keyframes, and downloaded assets — into `DESIGN.md`, then clone-code reusable primitives against that contract.
   Final QA for both runs `/visual-qa` in reference-fidelity mode: compare the actual UI against the reference pixel-by-pixel and verify the code is an extensible design-system implementation, not a screenshot-matched one-off.
2. **Greenfield or explicit high-craft/design-system setup:** start with the brief and any existing project conventions. When a design decision remains open, use the lightest applicable source before writing `DESIGN.md`:
   - Use `references/design/_INDEX.md` to choose an applicable style or brand reference. Read a selected reference in full. Use `ui-ux-db` when you need palette, type, or domain options.
   - Use `references/design/lazyweb.md` when you need examples from shipped products, or `references/design/stylegallery.md` when you need a spatial pattern. Follow the selected reference's retrieval and evidence steps. Use `read` for other static sources; use `skill://browser` for live interaction or rendering.
   - Use the image-first route when the brief calls for image concepts or when a visual decision needs images to compare. An explicit high-craft brief alone does not require image generation. Do not generate a competing target for a supplied reference.
   Record the sources you used, the decisions they informed, and the resulting project tokens and primitives in `DESIGN.md`. Order content by the visitor's task, not by the reference's visual symmetry. Do not copy brand assets or text. Run the Primitive Showcase Gate when `references/design/README.md` requires it.
3. **Existing project with `DESIGN.md` or a component system:** read it, follow it, and update it before implementation only when the requested work needs a new token, primitive, state, motion rule, accessibility constraint, accepted debt, or reference-fidelity requirement. Existing rendered UI evidence is sufficient to establish taste direction for ordinary work.
4. **Existing project with UI but no `DESIGN.md` and no reusable component layer:** preserve the current look with copy-nearby styling for ordinary work. Ask about extracting a real `DESIGN.md` plus reusable components only when the user explicitly requests a design system, greenfield/high-craft refactor, or the change genuinely requires new shared primitives.

When the scoped design-system gate applies, the resulting `DESIGN.md` is the implementation contract: tokens, typography, spacing, primitives, motion, responsive behavior, accessibility constraints, and accepted debt must be named there before code uses them. For ordinary work, the existing UI/component patterns are the contract.

## Visual QA handoff

Hand `skill://visual-qa` the actual render target, the scoped surface list (including consumers of changed shared UI), the intended change and applicable design or fidelity reference, and any matched before captures. For stateful changes, include the state table, the expected transitions and preserve/clear assertions, and the available authorized data and ways to reach the cases. The [behavior evidence guide](skill://visual-qa/references/behaviour-evidence.md) owns executed checks H12–H19. Source tracing can explain a cause but cannot prove what the user sees. Report an applicable case that could not be run or observed as UNVERIFIED with the reason; use N/A only for an inapplicable case. For static-only changes, note that no state or flow changed and still verify the real render.

For web work, pass the existing detect JSON with the build, page/state, scan settings and viewport coverage it represents. Identify blocked scans; an empty findings list alone does not establish coverage.

Retain visual QA's applicable capture matrix, accessibility and behavior checks, approval boundaries, and independent assessment. Pass consequential design decisions, evidence and unresolved debt to `skill://review-work` for significant work; it does not replace visual QA.

## Ruleset 1 — design (`references/design/`)

The reference library has an architecture guide, taste skills (Layer A), and brand design systems (Layer B). Pick one reference per layer when the task needs both. Read `README.md` for routing and Design QA, or `_INDEX.md` when the brief does not point to a clear style or brand.

### Layer 0 — architecture

| File | Read when |
|---|---|
| `design-system-architecture.md` | The scoped Design System Gate applies and the project has no `DESIGN.md`, or the requested work extracts a design system from existing UI code. Missing `DESIGN.md` alone does not trigger creation for ordinary existing-UI work. |

### Layer A — taste skills (pick AT MOST ONE style skill; they encode opposing philosophies)

| File | Read when the user says… |
|---|---|
| `taste-skill.md` | A company or product marketing site whose brief fits its approach to copy, real product imagery, and page rhythm. Reference only; do not apply its layouts to dashboards, admin tools, or other neutral UI. See [Taste Skill in OMP](references/design/README.md#taste-skill-in-omp). |
| `minimalist-skill.md` | "minimal", "clean", "Notion-like", "Linear-like", "editorial". |
| `brutalist-skill.md` | "brutalist", "raw", "Swiss", "experimental", "anti-design". |
| `soft-skill.md` | An explicitly requested calm, soft, refined aesthetic. This reference is not the Apple Liquid Glass route. |
| `image-to-code-skill.md` | "Generate the design first, then code it." Pair with one imagegen file below. |
| `stitch-skill.md` | Stacks on any style skill for Google Stitch compatibility or a `DESIGN.md` doc export. A complete worked export ships as `stitch-design-example.md`. |
| `interaction-skill.md` | Adds interaction mechanics and reduced-motion checks. The beui.dev source is optional unless you borrow its mechanism. |
| `ambience-skill.md` | Adds guidance for atmosphere, reveals, scroll chapters, and surface effects. The retrofit checklist also applies to effects built without React Bits. |
| `imagegen-frontend-web.md` / `imagegen-frontend-mobile.md` / `imagegen-brandkit.md` | Image-only output (mockup, app-screen concepts, brand board). These NEVER write code — switch to `image-to-code-skill.md` if code is wanted. |

### Layer B — brand design systems (orthogonal to Layer A; stack freely)

When the user names a brand or site — "Linear-style", "like Stripe's landing", "Aside-style browser agent" — load `references/design/<brand>.md` as the token source of truth (palette, type scale, components, do/don'ts). [The design index](references/design/_INDEX.md) lists 69 Open Design brand references and OMP's own Aside reference, with mood shortcuts. Extract the tokens and apply them to the project's own content — never copy logos or trademarked imagery. If the named brand is missing, fall back to a Layer A mood match or the external design research through the exposed browser tools.

### React dev tooling

| File | Read when |
|---|---|
| `react-dev-tooling-skill.md` | A React project lacks react-grab / react-scan / react-doctor, or you need per-framework install snippets and the dev-only gating pattern (`NODE_ENV === 'development'`). |

## Ruleset 2 — perfection (`references/perfection/`)

| File | Read when |
|---|---|
| `README.md` | Explicit high-craft implementation, performance/audit work, or implementation subject to an existing project audit gate. Loading it for design guidance does not itself require Lighthouse. Carries real-browser audit guidance, explicit-audit score targets, architectural fixes, UX preservation, and audit reporting. |
| `react-perf-tooling.md` | Before ANY React audit. The Playwright + `playwright-lighthouse` + `react-scan/lite` injection recipe, per-route render budgets, and the React-specific root-cause checklist. Lighthouse 100 with 30+ unnecessary renders is NOT done. |
| `state-and-flow.md` | Before changing a path's user-visible reads, writes, preconditions, persisted/restored state or multi-step flow. The table and implementation rules apply on the actual platform; this does not trigger an audit. |
| `craft-floor.md` | Writing or modifying web frontend code: computed-value floors for browser surfaces, type scale, heading spacing, group separation, measure and tracking, plus the first-draft patterns kept out. |
| `detect.md` | After a web draft renders and before `/visual-qa`: the bundled detect SDK and CLI, its config, waivers, and how to read errors, warnings and advisories. |

When an explicit performance/audit request or existing project audit gate applies, audit the production build with the project's existing real-Chrome Lighthouse Node API or Playwright audit runner, if installed. Record the runner and package prerequisites; this port does not ship the upstream Python wrapper (it assumes a private Playwright websocket transport and installs global npm packages). Run mobile AND desktop presets, 3-5 runs, take the median, diagnose from the JSON report. No runner available means unverified performance, not an invented score.

## Ruleset 3 — ui-ux-db (`references/ui-ux-db/`)

`README.md` documents the search CLI and the master-plus-overrides persistence pattern. The CLI finds `data/` relative to its script, regardless of the working directory. Run it from the user's project directory (`--persist` writes `design-system/` into the current directory) and keep `-B` so no bytecode lands inside the skill directory:

```bash
python3 -B "$FRONTEND_DIR/references/ui-ux-db/scripts/search.py" "<query>" --design-system -p "Project"   # full design-system generation
python3 -B "$FRONTEND_DIR/references/ui-ux-db/scripts/search.py" "<query>" --domain <domain>             # targeted lookup
python3 -B "$FRONTEND_DIR/references/ui-ux-db/scripts/search.py" "<query>" --stack <stack>               # stack best practices
```

Domains: `product` `style` `typography` `color` `landing` `chart` `ux` `react` `web` `icons` `google-fonts`. Stack lookup requires explicit `--stack`; supported examples include `html-tailwind`, `react`, `nextjs`, `vue`, `svelte`, `astro`, `swiftui`, `react-native`, `flutter`, `shadcn`, and `jetpack-compose`. Read the CLI help for the complete registry. The database follows the pinned upstream corpus; local motion-dial and additional desktop-stack extensions are not included.

## Ruleset 4 — designpowers (`references/designpowers/`)

`README.md` routes the pinned `Owl-Listener/designpowers` corpus for the selected design deliverable. Record its findings in the existing design or handoff artifact. It does not replace this skill, `/visual-qa`, `/super-plan`, `/super-run`, or `/review-work`.

## Quick routes — most common requests

Apply Phase 0 scope to these shortcuts: `perfection/README.md` loads for explicit high-craft work, performance/audit work, or an existing project audit gate, not merely because code changes. Ordinary existing-UI work keeps its current visual language and uses only the relevant mechanics references; it does not require a new Layer A/Layer B direction or `DESIGN.md`.

| Request | Load |
|---|---|
| "Build a company landing page" (no direction given) | `design/README.md` + `design/taste-skill.md` if its marketing approach fits. Apply Phase 0 before adding brand or audit guidance. |
| "Aside-style AI browser / browser agent launch page" | `design/README.md` + `design/aside.md` + `design/taste-skill.md` + `perfection/README.md` |
| "Linear-style landing page" | `design/README.md` + `design/linear.app.md` + `design/taste-skill.md` + `perfection/README.md` |
| "Premium SaaS hero like Stripe" | `design/README.md` + `design/stripe.md` + `design/soft-skill.md` + `perfection/README.md` |
| "Improve this existing dashboard" | `design/README.md` + [anti-slop review](references/design/anti-slop.md); inspect the current surface first, preserve its identity for polish, and keep audit guidance scoped as above |
| "Redesign this marketing site" | `design/README.md` + [anti-slop review](references/design/anti-slop.md) first; add `design/taste-skill.md` only if its marketing approach fits |
| "Remove AI slop" / "make this less generic" | [anti-slop review](references/design/anti-slop.md) + `design/README.md`; choose correction scope from observed issues, not a blanket style ban |
| "Finish the implementation" / "Stop using placeholders" | Apply [OMP's complete-delivery rule](references/design/README.md#step-7--is-any-requested-work-unfinished); no extra reference |
| "Add micro-interactions" / "animate this" / "make it feel alive" / "polish the interactions" | `design/README.md` + `design/interaction-skill.md`. Keep the existing style and motion stack unless the brief calls for a change. |
| "Add an animated background" / "animate the headline" / "cinematic scroll" / "spotlight or tilt cards" | `design/README.md` + `design/ambience-skill.md`. Add a style reference only when the brief calls for one. |
| "Build this screenshot / Imagen mock / Stitch output exactly" | `design/README.md` + `design/image-to-code-skill.md` + `perfection/README.md` + `/visual-qa` reference-fidelity mode |
| "Audit my site" / "make this page faster" | `perfection/README.md` (+ `perfection/react-perf-tooling.md` if React) |
| "Mockup image of a fintech app" — no code | `design/imagegen-frontend-mobile.md` (+ a Layer B brand if named) |
| "What palette/fonts fit a wellness brand?" | `ui-ux-db/README.md` → search CLI |
| "Where should this go?" / "the layout breaks here" / scroll + containment | `design/layout-skill.md`. Add `design/stylegallery.md` if you need a spatial pattern. |
| "What do shipped apps in this space look like?" / design-direction research | `design/lazyweb.md` (curl-only) + `design/_INDEX.md` shortlist |
| "Set up this React project" | `design/README.md` + `design/react-dev-tooling-skill.md` |
| "Use designpowers", "make the design workflow stronger", "add personas/accessibility/debt/handoff" | `design/README.md` + `designpowers/README.md` (+ `perfection/README.md` for explicit high-craft implementation, performance/audit work, or an existing project audit gate) |

## Shared axioms (all four rulesets agree — apply always)

- **For scoped design-system/high-craft work, no design system = no UI work.** Ordinary existing-project changes may follow the current rendered UI and component patterns; new shared decisions should be documented.
- **Concrete reference = contract.** When a screenshot, mockup, or annotated reference exists, match its pixels, copy, component structure, and responsive intent unless the user accepts a deviation.
- **Never weaken UX OR flatten the surface to buy points.** No dropping animations, hiding content, simplifying interactions, or replacing rendered/lit material with flat fills and flat geometric primitives for an explicitly requested Lighthouse audit or a deadline.
- **No emojis as icons.** SVG icon sets only (Lucide, Heroicons, Radix, Phosphor).
- **GPU-composited animation only** — `transform`, `opacity`, `filter`; never animate layout properties.
- **Motion follows the surface's purpose.** Task UI favors interaction and state feedback. A requested expressive experience may use an intentional ambient or reveal treatment under the ambience route's reduced-motion and runtime checks; avoid unrelated motion competing with the content.
- **Done is the `visual-qa` gate, not your own glance.** The verifier owns its HIG-based checklist, the applicable capture matrix across all affected surfaces, and the dual-oracle completion gate on fresh evidence. The state table supplies expected behavior, not a second checklist or a larger visual matrix.

## When to load something else instead

| Situation | Load |
|---|---|
| Brand/style not among the 70 in `references/design/`, or the user says "Open Design" | external design research with `read` for static sources or `skill://browser` for native Eval interaction/rendering under host routing; record provenance |
| Driving a browser or native app for the Design QA phase | `skill://visual-qa` plus `skill://browser` for the native Eval web route. For desktop work, use the native Eval `computer` contract. |
| Pure TypeScript/logic work with zero visual surface | Follow the project's coding guidance; load only relevant skills actually listed by OMP. |

## Activation

Use for any frontend, web UI, UX, visual, design, styling, layout, animation, performance, accessibility, or SEO work — building, redesigning, auditing, or generating mockups. Not for backend, CLI, or pure-logic tasks with no visual surface.
