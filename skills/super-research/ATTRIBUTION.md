# ATTRIBUTION / NOTICE

SUPER Research is authored for OMP. The projects below inspired research/report ideas; no third-party source is vendored or redistributed here.

## Inline HTML report delivery

- Workflow source: [Oh My OpenAgent v5.1.79 research delivery](https://github.com/code-yeongyu/oh-my-openagent/blob/822bd923038c88427b450744de75e0fa7d7401cd/packages/shared-skills/skills/ulw-research/SKILL.md).
- Adaptation: show the verified report using [OMP v19.1.0's client-advertised `renderEmbeds` contract](https://github.com/can1357/oh-my-pi/blob/a7135b8f31826c878734388b648f52bed8da436e/packages/coding-agent/src/prompts/system/system-prompt.md), with the existing local report gates and link fallback.

## Report fidelity

- Workflow sources: Oh My OpenAgent v5.1.79 [`source-snapshot.mjs`](https://github.com/code-yeongyu/oh-my-openagent/blob/822bd923038c88427b450744de75e0fa7d7401cd/packages/shared-skills/skills/ulw-research/scripts/source-snapshot.mjs), [`fact-commands-verify.mjs`](https://github.com/code-yeongyu/oh-my-openagent/blob/822bd923038c88427b450744de75e0fa7d7401cd/packages/shared-skills/skills/ulw-research/scripts/fact-commands-verify.mjs), and [`fidelity-records.mjs`](https://github.com/code-yeongyu/oh-my-openagent/blob/822bd923038c88427b450744de75e0fa7d7401cd/packages/shared-skills/skills/ulw-research/scripts/fidelity-records.mjs).
- Upstream license: [Sustainable Use License 1.0](https://github.com/code-yeongyu/oh-my-openagent/blob/822bd923038c88427b450744de75e0fa7d7401cd/LICENSE.md).
- Adaptation: independently implemented source retention, source-bound numeric values/direct quotes, and byte-bound delivery checks. No upstream code, interviews, workforce, or unrelated fidelity gates are redistributed.

## insane-research (fivetaku)

The claim-graph data-flow lock and displayed-source-ID resolution are inspired by **insane-research**: high-risk non-code assertions require independent sources, counter-search and primary backing; every displayed source ID must resolve in the existing ledger.

- Source: [insane-research v2.14.0, `eba50fc`](https://github.com/fivetaku/insane-research/tree/eba50fc2cb17b453b56859723622c1bc60d23cf6), including [`eval_report.py`](https://github.com/fivetaku/insane-research/blob/eba50fc2cb17b453b56859723622c1bc60d23cf6/skills/insane-research-main/scripts/eval_report.py).
- License: [MIT](https://github.com/fivetaku/insane-research/blob/eba50fc2cb17b453b56859723622c1bc60d23cf6/LICENSE); copyright (c) 2026 fivetaku.
- Adaptation: idea only, no code copied.

## latex-paper-skills (yunshenwuchuxun)

Verified bibliography entries tied to retrieved sources and citation-preserving prose refinement in `references/latex-report.md` are inspired by its citation-verification workflow and `latex-rhythm-refiner` skill.

- Source: https://github.com/yunshenwuchuxun/latex-paper-skills
- Referenced snapshot: `d0f1061`, 2026-03-25.
- License: MIT (copyright (c) 2026 renocrypt, declared in its LICENSE).
- Adaptation: ideas only; no validators, templates or prompt text copied.

## latex-document-skill (ndpvt-web)

The LaTeX reference's multipass compilation, log-first error diagnosis, rendered-page previews, Unicode-aware engine selection and long-document source structure are inspired by this project.

- Source: https://github.com/ndpvt-web/latex-document-skill
- Referenced snapshot: `54279f7`, 2026-08-08.
- License: MIT.
- Adaptation: ideas only; no upstream compile scripts, templates or text copied.
