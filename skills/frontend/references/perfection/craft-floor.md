# Craft floor: the numbers a build must clear

Adapted from the `craft-floor` reference of [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0, Copyright 2025 Paul Bakaus), rewritten for this skill; see `ATTRIBUTION.md` section 6 for the license and the list of changes.

For build use, follow the reference routing in [Frontend](../../SKILL.md); this file does not add an audit or another required read. For standalone Visual QA, use only the applicable checklist criteria here (A3, A13, B8, E7, F8, F9). Check the rendered output or computed values as indicated, not the source alone.

- **Floors** (marked *floor* below) hold under every style skill and brand. A project's `DESIGN.md` may raise them, never lower them.
- **Defaults** (every other line) hold until the brief asks otherwise. That means the brief's own words, a concrete reference, or a route the brief chose that names the value or pattern: a Layer A style skill or Layer B brand under `references/design/`, or the ambience route. Brutalist display scale and tracking, a brand's labels above headings, and the ambience route's blur reveals and glowing-border cards are examples. The route wins for that one item only. Record the deviation in the brief or `DESIGN.md` so `/visual-qa` reads it as chosen, not generated.

## Browser surfaces

*Floor.* The parts of a page the browser draws by default ship with no design unless you give them one. Theme every one that the surface has, from the palette tokens, in both themes:

| Surface | What to set |
|---|---|
| Text selection | `::selection { background: <accent at low alpha>; color: <ink> }`; the default system blue never shows. |
| Caret | `caret-color: <accent or ink>` on inputs, textareas and contenteditable. |
| Scrollbars | `scrollbar-color: <thumb> <track>` and `scrollbar-width: thin` on scroll containers that keep a visible bar. Overlay scrollbars stay overlay (`/visual-qa` A5); this styles the bar, it never adds a gutter. |
| Focus ring | `:focus-visible { outline: 2px solid <focus token>; outline-offset: 2px }`, visible on every surface colour. |
| Underlines | `text-underline-offset: 0.15em` to `0.25em` and `text-decoration-thickness` from the type scale on links, so the line clears descenders. |
| Numerals | `font-variant-numeric: tabular-nums` on every column, counter, timer, price and table cell that changes or aligns. |

Exempt: a surface with no instance of the element (no inputs means no caret), and a native control the brief keeps unstyled on purpose.

## Type and spacing floor

| Rule | Floor | Read from |
|---|---|---|
| Type scale steps (*floor*) | Each step of the heading ladder (display, h1, h2, h3) and the step from the smallest heading to body differ by at least 1.25x in size. The body-family roles (lead, body, small, caption, overline or label) may sit closer, but each also differs from its neighbour by weight, colour or case, never by size alone. | computed `font-size` of each role in use |
| Space around a heading | The space above a section heading is at least 1.5x the space below it, so the heading belongs to the content it introduces. | computed margin/padding plus the parent gap |
| Group separation | The gap between groups is at least 2x the gap inside a group. | computed `gap` / margins of siblings |
| Body measure (*floor*, A3; Latin prose) | Latin body prose runs 65–75 characters per line on desktop and at least 45 on a phone. Judge full rendered lines of actual prose, not a short final line or isolated label. CJK and mixed-script text uses actual-language readability and phrase/punctuation wrapping; never shrink type or introduce overflow merely to meet Latin character counts. | actual copy, loaded fonts and line breaks at the applicable desktop and phone captures (1440 and 390 for web) |
| Display size | A display heading stays at or under 6rem unless the chosen route sets a larger display scale. | computed `font-size` |
| Tracking | Letter spacing stays at or above -0.04em unless the chosen route sets tighter display tracking; -0.02em to -0.03em usually reads better on large type. Body text keeps 0. | computed `letter-spacing` / `font-size` |

Run the real copy at every captured width. Fix overflow and unintended wrapping; a deliberately multiline display treatment follows the brief.

## Contextual design review (E7, F9)

Use [anti-slop review](../design/anti-slop.md) for generated scaffolds, hierarchy, tint and decorative effects. These are visual-review questions under the brief and existing design contract, not style-only lint failures. Keep informative labels, intentional groupings, semantic color and chosen materials; judge actual legibility and contrast on the render.

- **E7 — tint and shadows:** check that foregrounds remain legible and effects support the chosen material instead of obscuring content. A requested glow or hard shadow is judged against that reference, not rejected for its shape alone.
- **F9 — generated scaffolds:** check whether labels, repeated cards, metrics and numbering carry useful information. Keep legitimate groupings and state cues; remove only unsupported additions within the requested scope. Hand the reviewer these applicable criteria and the chosen reference/route exceptions, not a bare link.

## What this skill does not take from the source

The upstream reference disagrees with rules this skill already holds; ours win:

- Blur, `backdrop-filter` and `filter: blur()` are not general motion materials. They animate only in an ambience reveal the brief asked for (`references/design/ambience-skill.md`), and never under `prefers-reduced-motion` (`/visual-qa` G4).
- Leave labels above headings out by default. Keep one when it conveys useful information or belongs to the chosen design contract; see [anti-slop review](../design/anti-slop.md#review-signals-with-their-counterexamples).
- Both light and dark themes ship (`/visual-qa` E1); the theme is not picked per product category.
- An intentional spring is allowed where `DESIGN.md` names it; review the motion against that contract and reduced-motion behavior.
- A typeface the project chose (for example Inter in a product that matches its platform) is never a finding because it is common.
- Scrollbars follow the overlay rule above; this skill never asks for a decorative custom scrollbar.
