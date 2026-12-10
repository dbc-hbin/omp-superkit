# ATTRIBUTION / NOTICE

This OMP extension redistributes the reference assets below under their original
licenses. Each upstream's license and required notices are reproduced below.
Modifications to the original files are noted where applicable.

Git does not track the generated third-party references. The upstream revisions live in Git
submodule pointers and `upstream/frontend-refs.lock.json`. Follow the repository README to
fetch the pinned sources and generate the references.
The generator writes the existing runtime paths in this skill's `references/` tree.
It copies file bodies verbatim except for the existing scoped OMP adaptations in
`upstream/adapt-frontend-refs.mjs`, description quoting in designpowers skill
references and suppression of Python sibling-import bytecode writes. The manifest in
`upstream/frontend-refs-manifest.mjs` owns the exact output allowlist.
OMP-owned guides and integration documents remain tracked; the generated reference
bodies do not. A deployment must include the materialized `skills/` tree.

---

## 1. Open Design (brand design-system DESIGN.md references)

The brand design-system reference files under `frontend/references/design/<brand>.md`
(Apple, Stripe, Linear, Nike, BMW, Airbnb, Bugatti, Tesla, and the other named brands)
are path-mapped verbatim copies of the `design-systems/<brand>/DESIGN.md` files from the
Open Design project. They are not committed here; the build materializes them from the
pinned submodule under `upstream/skills/open-design` into
`frontend/references/design/<brand>.md` (dots in `<brand>` map to dashes for the upstream
directory name, e.g. `linear.app` -> `linear-app`).

- Source: https://github.com/nexu-io/open-design
- Copyright 2026 Open Design contributors
- Licensed under the Apache License, Version 2.0 (the "License"); you may not use these
  files except in compliance with the License. You may obtain a copy of the License at:

      http://www.apache.org/licenses/LICENSE-2.0

  Unless required by applicable law or agreed to in writing, software distributed under
  the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
  KIND, either express or implied. See the License for the specific language governing
  permissions and limitations under the License. A full copy of the Apache-2.0 license
  text is provided in `LICENSE-Apache-2.0.txt` alongside this notice.

- **Changes (Apache-2.0 §4(b)):** the original `DESIGN.md` design-system files are
  redistributed verbatim. The only modification is path-mapping: each upstream
  `design-systems/<brand>/DESIGN.md` is renamed to `frontend/references/design/<brand>.md`
  (with dots in the brand name mapped to dashes for the upstream directory lookup). The
  file contents are byte-for-byte identical to the pinned upstream commit; no text is
  abridged, summarized, or rewritten.

- **Trademark notice:** All product names, brand names, trademarks, and registered
  trademarks referenced in these design-system files (e.g. Apple, BMW, Airbnb, Bugatti,
  Stripe, Nike, Tesla, and other named brands) are the property of their respective owners
  and are used for identification and descriptive purposes only. This project is not
  affiliated with, endorsed by, or sponsored by any of those brands. No trademark license
  is granted under the Apache License 2.0 (Section 6). Named typefaces are referenced by
  name only; no font binaries are included.

---

## 2. Leonxlnx — Taste Skill, Taste Skill Classics, and ImageGen Skills

The build materializes these MIT-licensed Markdown references to flat paths under
`frontend/references/design/`. The mapped references retain applicable OMP adaptations
through `upstream/adapt-frontend-refs.mjs`.

- [Taste Skill](https://github.com/Leonxlnx/taste-skill)
  (`upstream/skills/taste-skill`): `skills/taste-skill/SKILL.md` maps to `taste-skill.md`.
  OMP redistributes the `design-taste-frontend` Markdown as a reference, not the kit's
  scripts, companion files, or assets. The upstream workflow requires the
  [official kit](https://github.com/Leonxlnx/taste-skill#install) separately.
- [Taste Skill Classics](https://github.com/Leonxlnx/taste-skill-classics)
  (`upstream/skills/taste-skill-classics`): `skills/<name>/SKILL.md` maps to `<name>.md`
  for `gpt-tasteskill`, `minimalist-skill`, `brutalist-skill`, `soft-skill`, and
  `stitch-skill`. The worked export `skills/stitch-skill/DESIGN.md` maps to
  `stitch-design-example.md`.
- [ImageGen Skills](https://github.com/Leonxlnx/imagegen-skills)
  (`upstream/skills/imagegen-skills`): `skills/image-to-code/SKILL.md` maps to
  `image-to-code-skill.md`, `skills/brandkit/SKILL.md` maps to `imagegen-brandkit.md`,
  and `skills/imagegen-frontend-{web,mobile}/SKILL.md` maps to the corresponding
  `imagegen-frontend-{web,mobile}.md`.

```
MIT License

Copyright (c) 2026 Leonxlnx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 3. UI/UX Pro Max — Design Intelligence Skill (Next Level Builder) — ui-ux-db

The build materializes the UI/UX Pro Max search engine, design-system and preview
scripts, and datasets under `frontend/references/ui-ux-db/`. The manifest maps the
Python modules and CSV datasets from `src/ui-ux-pro-max/` in the pinned submodule
under `upstream/skills/ui-ux-pro-max`. Dataset filenames match the search engine's
registry.
The generated quick reference comes from `src/ui-ux-pro-max/templates/base/quick-reference.md`.
The local `README.md` is an OMP integration guide, not the upstream skill entrypoint.
The build preserves the CSV files verbatim. It inserts `sys.dont_write_bytecode = True`
before each Python script's first sibling import so normal searches do not modify the
installed skill.

- Source: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- "UI/UX Pro Max" is the upstream project's branding; no trademark rights are granted by
  the MIT license, and this distribution does not claim that name as its own.

```
MIT License

Copyright (c) 2024 Next Level Builder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 4. designpowers (Owl-Listener) — design operating-layer references

The designpowers reference corpus under `frontend/references/designpowers/vendor/` is
path-mapped from the designpowers project. It is not committed here; the build
materializes the selected files from the pinned submodule under
`upstream/skills/designpowers`. The materialized set includes the
upstream `LICENSE`, ten `agents/*.md` role-reference files, and selected
`skills/*/SKILL.md` files renamed to `vendor/skills/*/reference.md` so they remain
reference documents instead of nested skill entrypoints. Bridge/state/router integration skills are intentionally
excluded; see `frontend/references/designpowers/UPSTREAM.md` for the allowlist and
exclusion list. The generator retains this port's existing OMP role, tool, state-path
and reference-link adaptations through `upstream/adapt-frontend-refs.mjs`, then applies
the frontmatter description quoting normalization described above.

- Source: https://github.com/Owl-Listener/designpowers

```
MIT License

Copyright (c) 2026 MC Dean

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 5. Project-original files

`frontend/SKILL.md`, `frontend/references/design/README.md`, `_INDEX.md`, `aside.md`,
`design-system-architecture.md`, `react-dev-tooling-skill.md`,
`frontend/references/perfection/README.md`, `react-perf-tooling.md`, and
`frontend/scripts/perfection/lighthouse-audit.py` are original to this project and require
no third-party attribution. The perfection docs and script only invoke third-party tools
(react-scan, react-doctor, react-grab, playwright-lighthouse, lighthouse, chrome-launcher)
at runtime; no source from those tools is vendored, so their licenses are not carried here.

`frontend/references/design/aside.md` is a project-original synthesis from live browser
capture evidence and a local reconnaissance run following the MIT-licensed
`JCodesMore/ai-website-cloner-template` workflow; it is not copied from Aside or from the
template. Aside names, trademarks, product text, and visual assets remain the property of
their respective owners and are referenced only for descriptive design-analysis purposes.

`frontend/references/design/lazyweb.md` is a project-original, curl-only operating guide
for the Lazyweb (lazyweb.com) design-research API, written from live endpoint verification;
no Lazyweb source, documentation text, or screenshot content is vendored. Lazyweb names
remain the property of their owner, and the guide grants no license to ship, trace, or
commit reference screenshots harvested through it.

`frontend/references/design/interaction-skill.md` is a project-original, curl-only
operating guide for consulting the beui.dev animated-component registry during interaction
and motion work, written from live endpoint verification; no beui.dev source code,
documentation text, or component implementations are vendored. beui.dev names remain the
property of their owner, and the guide instructs reading component source for mechanism
extraction only, not vendoring it into references or projects.

`frontend/references/design/ambience-skill.md` is a project-original, curl-only operating
guide for consulting the react-bits (reactbits.dev) animated-component registry during hero
atmosphere, background, typographic-motion, and card-surface work, written from live endpoint
verification; no react-bits source code, documentation text, or component implementations are
vendored. react-bits is distributed under MIT plus the Commons Clause, which permits use inside
applications but forbids redistributing or porting the components themselves; the guide
therefore instructs reading component source for mechanism extraction only and never vendoring
it into references, design documents, or this repository. React Bits names remain the property
of their owner.

`frontend/references/design/clone-from-url.md` is a project-original runtime-extraction
workflow guide. Its browser + `getComputedStyle` clone approach follows the same
MIT-licensed `JCodesMore/ai-website-cloner-template` clone-website workflow that `aside.md`
cites; no source from that template is copied. It carries no third-party attribution beyond
that lineage note, and it grants no license to copy any target site's trademarks, brand
assets, or proprietary copy.

`frontend/references/design/grounding.md` and
`frontend/scripts/detect/core/collect-files.ts` are project-original files and
require no third-party attribution. The former draft-guard and accent-stripe scripts
were removed during the OMP debloat.

## 6. Impeccable (Paul Bakaus): craft-floor rules

`frontend/references/perfection/craft-floor.md`, the "Browser surfaces", "Type and spacing
floor" and generated-scaffold rules in `frontend/SKILL.md`, and the matching
`visual-qa/SKILL.md` checklist items (A3 measure, A13, B8, E7, F8, F9) are adapted from
`skill/reference/craft-floor.md` of the Impeccable project, rewritten in the upstream
project's words with a few short phrases kept close to the source.

- Source: https://github.com/pbakaus/impeccable
- Adapted from upstream commit: 5e745ace7e151feb2a93d360d0281fe39448b857
- Copyright 2025 Paul Bakaus
- Licensed under the Apache License, Version 2.0 (the "License"); you may not use these
  files except in compliance with the License. You may obtain a copy of the License at:

      http://www.apache.org/licenses/LICENSE-2.0

  Unless required by applicable law or agreed to in writing, software distributed under
  the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
  KIND, either express or implied. See the License for the specific language governing
  permissions and limitations under the License. A full copy of the Apache-2.0 license
  text is provided in `LICENSE-Apache-2.0.txt` alongside this notice.

- **Changes (Apache-2.0 §4(b)):** the rules were selected and rewritten. Kept: the
  browser-surface list, more space above a heading than below it, the 65-75ch body
  measure, the 6rem display cap, the -0.04em tracking floor, and the scaffold and shadow
  patterns. Added: a property per browser surface, the 1.25x type-scale step, the 1.5x
  above-versus-below heading ratio, the 2x between-versus-within group gap, the phone
  measure floor, the split into floors and route-overridable defaults, and the `/visual-qa`
  item mapping. Dropped because they conflict with this skill: blur and `backdrop-filter`
  as general motion materials, choosing one theme per product category, decorative custom
  scrollbars, a blanket bounce-easing ban, and the common-typeface ban.

## 7. frontend-detect SDK: Impeccable detector logic and a StyleGallery reflow check

`frontend/scripts/detect/` (the SDK, its rules under `rules/`, and the CLI) and
`frontend/references/perfection/detect.md` reimplement in TypeScript the rule logic of the
Impeccable detector (`crates/core`, `crates/detect`, `crates/foundation/src/registry.rs`) at
the upstream commit named in section 6. No Rust or JavaScript source is copied; the rule ids,
thresholds, exemptions and the `data-impeccable-ignore` waiver attribute follow upstream so
findings stay comparable. The license, copyright line and license text pointer in section 6
apply to this derived work as well.

- **Changes (Apache-2.0 §4(b)):** a new TypeScript implementation over a browser-captured
  page snapshot instead of upstream's Rust engine and WASM bundle; every rule description
  and fix hint is rewritten; `low-contrast` is an error rather than a warning; project
  design tokens are configuration rather than files; the all-caps body check excludes
  caseless and primarily CJK copy, and line-length hints distinguish Latin from other scripts;
  style-only rules and their font/easing
  allowlists were removed in the OMP debloat; a `data-detect-ignore` waiver is added beside upstream's; telemetry, the hosted
  design-direction service, the edit hook, the live mode and the browser extension are not
  ported.

The `viewport-reflow` rule and the reflow pass in `detect.ts` (render at 320, 375, 768, 1024
and 1440 px, append an unbroken stress string at 320 px, report horizontal overflow) follow
the layout verification matrix and `tests/pattern-runtime.spec.mjs` of StyleGallery.

- Source: https://github.com/changeroa/StyleGallery
- Adapted from upstream commit: 0bf928f6269b1cb6cf24f04e0bf28a8ce2bbc0ff
- Code licensed under the MIT License (Copyright (c) 2026 IYEN); documentation under
  CC BY 4.0.

## OMP port modifications (2026-10-08)

The OMP port restored omitted third-party taste, brand and designpowers references. Files with runtime routing are modified for OMP: no disabled design-family dependency, no fictional browser/provider API or agent type; local native handoff and database research replace unavailable skill routing. Native workflow/platform references and UI/UX search scripts/CSV data are copied from the installed `.agents/skills/native-ui-design` and `.agents/skills/ui-ux-pro-max` source (Next Level Builder MIT notice above), with local path/routing adaptations. The native reference provenance is preserved as historical source labels, not a dependency on those skills. Third-party role/source references are adapted to the lead-owned state and actual OMP role contracts. Their bodies are no longer claimed byte-for-byte unchanged.

`references/design/component-catalogs.md` keeps chart routing pointed at the local database. A Python Lighthouse wrapper is omitted because it depends on a private Playwright websocket path and global npm installation; real installed project-runner audit guidance remains.

## 8. Researched anti-slop procedure

`references/design/anti-slop.md` is a scoped OMP adaptation written after reviewing the
primary sources below on 2026-12-08. The frontend router and craft-floor reference
delegate contextual design review to it. Source pins here document research inputs;
they do not update the materialized libraries or install another skill/runtime.

| Source and author | Reviewed revision | License | Selected contribution |
| --- | --- | --- | --- |
| [Anthropic frontend-design](https://github.com/anthropics/skills/blob/41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f/skills/frontend-design/SKILL.md), Anthropic | `41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f` | [Apache-2.0](https://github.com/anthropics/skills/blob/41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f/skills/frontend-design/LICENSE.txt) | Subject-specific choices, informative structure and plan/critique |
| [Impeccable](https://github.com/pbakaus/impeccable/blob/39ae24459df910d1edbfc313ffe4ca2e5e1c53d4/skill/SKILL.src.md), Paul Bakaus | `39ae24459df910d1edbfc313ffe4ca2e5e1c53d4` | Apache-2.0; section 6 and included license text | Surface purpose, brief precedence, refinement versus redesign |
| [Unslop](https://github.com/heydamir/unslop/blob/8091f22aaf303843caf45528541f746b4767e3de/skills/unslop/SKILL.md), Damir Sokolovsky ([@heydamir](https://x.com/heydamir)) | `8091f22aaf303843caf45528541f746b4767e3de` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Scoped correction, content preservation and language-aware review; also [CJK reference](https://github.com/heydamir/unslop/blob/8091f22aaf303843caf45528541f746b4767e3de/skills/unslop/references/cjk.md) |
| [improve-ui](https://github.com/ibelick/skills/blob/aa3806d9817883d1c9d7a0a31d14d22d2da06571/skills/improve-ui/SKILL.md), Julien Thibeaut | `aa3806d9817883d1c9d7a0a31d14d22d2da06571` | [MIT](https://github.com/ibelick/skills/blob/aa3806d9817883d1c9d7a0a31d14d22d2da06571/LICENSE) | Governing contract, affected consumer and evidence-backed correction |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill/blob/952435f63acece7d2fcb4b4d3c1786c1c43603e0/skills/taste-skill/SKILL.md), Leonxlnx | `952435f63acece7d2fcb4b4d3c1786c1c43603e0` | MIT; notice in section 2 | Comparison source; company-site-specific rules were not imported |
| [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md), Vercel Labs | `434b7f91364665f2f733b310ec54809bf8f37937` | [MIT](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/LICENSE) | Comparison source; existing accessibility and behavior checks remain authoritative |

**Changes:** selected ideas are rewritten and reconciled with OMP's existing scope,
permission and Visual QA contracts. The Unslop-derived portions are attributed to
Damir Sokolovsky and remain available under CC BY 4.0. No endorsement is implied.
The adaptation omits fixed aesthetic bans, mandatory approval pauses, arbitrary
render caps, prescribed packages and upstream runtime commands. It does not inherit
improve-ui's plan-only scope or its accessibility exclusions. Styling heuristics are
review candidates, while actual accessibility, behavior and explicit-reference
violations remain findings. CJK prose is not forced into Latin character-count floors.
Apache-2.0 text is included in `LICENSE-Apache-2.0.txt`.

MIT notice for the adapted improve-ui material:

```
MIT License

Copyright (c) 2026 Julien Thibeaut

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
