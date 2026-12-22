# Web implementation and evidence

## Before code

- Check package.json for actual dependencies and versions. Show the install command first if a dependency is missing; don't change stacks or install tools without authorization. Adapt borrowed components without `as any` or `@ts-ignore`.
- React diagnostics are optional for ordinary work. For React setup, missing diagnostics, authorized tooling changes or React audits, read [React dev tooling](design/react-dev-tooling-skill.md). Check the entry for react-grab and react-scan and the manifest and skills directory for react-doctor. Confirm development-only guards; correct leaks before proceeding within authority, otherwise report the blocker. No entry injection in libraries. Respect no-extra-dependency requests. Record missing diagnostics and use existing tools unless dependency and entry changes are explicitly authorized. For authorized setup follow the [React gate](design/README.md#phase-05--react-dev-tooling-gate-explicit-authorization-only). Diagnostics are required for explicit React performance/audit work and authorized additions.
- Isolate Next.js state, motion and portals in a client leaf, not the page. Use a minimum height of 100dvh for full-height heroes, not h-screen.

## On the render

Apply [craft floors](perfection/craft-floor.md) to computed values. Explicit references, the chosen style or established project language may override defaults, not floors. Avoid adding accent stripes to rounded surfaces, including pseudo-elements, shadows and gradients, unless required by the reference or project. Preserve focus, validation cues, hairlines and table rules. Don't fail a font, palette, decoration or copy for popularity or style alone.

Keep a control's width, height and padding fixed across states. Reserve slots for icons and the longest label; overlay the spinner on the hidden label. Meet the touch rule and at least 24×24 CSS px for pointer-only layouts.

Before visual QA run the [default web scan](perfection/detect.md#default-web-scan) for contrast, legibility, images, runtime errors, clipping, overlap, reflow and declared tokens. Pass QA the detect JSON with build, page/state, scan settings and viewport coverage. Identify blocked scans; empty findings alone don't establish coverage.

## WCAG 2.2 AA result

Every web UI or web design-system deliverable includes a table in the PR body, change description or reply. Give each item PASS / FAIL / N/A and real-browser evidence. Mark applicable checks blocked from observation UNVERIFIED with reasons, not N/A.

- Contrast (1.4.3, 1.4.11): both themes including placeholders, text 4.5:1, large text 3:1, icons and control edges 3:1.
- Focus (2.4.7, 2.4.11): rings visible, none entirely hidden by overlays or sticky bars.
- Target size (2.5.8) and keyboard (2.1.1, 2.1.2): all actions reachable without traps.
- Reflow and text spacing (1.4.10, 1.4.12): no sideways scroll at 320 CSS px except two-dimensional content; no clipping with WCAG text-spacing overrides.
- Dragging, authentication, help and redundant entry (2.5.7, 3.3.8, 3.2.6, 3.3.7): N/A when absent.
- State-stable controls: equal `getBoundingClientRect()` across states.

Fix failures or record accepted debt in DESIGN.md section 8 with user sign-off.

[Sources and licenses](../ATTRIBUTION.md).
