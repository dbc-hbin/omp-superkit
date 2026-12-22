# Establish the visual contract

Use after the [design router](design/README.md) selects the direction and applicable gates. Don't repeat a read. A new direction alone doesn't mandate a new design system.

## Concrete target

Treat a supplied reference as the contract. Don't generate a competing target.

- Screenshot, mockup, Stitch/Imagen output, Figma export, overview or annotated packet: follow [image to code](design/image-to-code-skill.md) and [perfection](perfection/README.md). Extract exact tokens, geometry, spacing, copy, component structure, states and responsive intent into DESIGN.md.
- Live site or URL to reproduce: follow [clone from URL](design/clone-from-url.md). Use a real browser and `getComputedStyle` to capture tokens, geometry, default/hover/focus/active states, transitions, keyframes and downloaded assets in DESIGN.md.

Build extensible primitives, not a screenshot-shaped one-off. Run visual QA in reference-fidelity mode: compare the actual render pixel by pixel, verify reusable implementation and match copy, structure and responsive intent unless the user accepts a deviation.

## Open decisions

Start from the brief and project conventions. Use the lightest source that resolves each open decision. Read chosen references in full.

- Use the [index](design/_INDEX.md) for style and named brand matches. Pick at most one style and one brand. Brand tokens guide color, type and components; use project content, not copied logos, trademarked imagery, assets or text. Marketing taste applies only to fitting company/product sites, never ordinary dashboards or admin tools.
- For Open Design, design libraries, Claude Design alternatives or missing brands/styles, research external sources and record provenance. Use the index for a mood fallback. Read static sources with `read`; use `skill://browser` for live rendering or interaction.
- For shipped examples use [Lazyweb](design/lazyweb.md); for spatial examples use [Style Gallery](design/stylegallery.md). Follow their retrieval and evidence steps. Order content by the visitor's task, not the reference's symmetry.
- Use image-first only for requested concepts or decisions needing visual comparison, not high craft alone. Pair [image to code](design/image-to-code-skill.md) with the router's web or mobile image guide; compare drafts and use the selected draft as the fidelity target.

## Before product UI

For the scoped Design System Gate, follow [architecture](design/design-system-architecture.md) if DESIGN.md is missing or extracting a system. In DESIGN.md record research sources and the decisions they informed, tokens, typography, spacing, primitives and states, motion, responsive behavior, accessibility constraints and accepted debt before use. Preserve expressive material through implementation. For greenfield or explicit design-system/high-craft work, pass the Primitive Showcase Gate first: section 5 primitives and required states, mobile/tablet/desktop visual QA in a showcase or equivalent harness. Fix both defects and expressive flatness against the chosen reference and recheck.

[Sources and licenses](../ATTRIBUTION.md).
