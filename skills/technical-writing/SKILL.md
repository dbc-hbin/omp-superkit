---
name: technical-writing
description: "Write or edit technical docs, RFCs, READMEs, PR descriptions, and commit messages for first-read clarity."
disable-model-invocation: true
---

# Technical writing

Write for a tired engineer reading once. Use everyday words and exact commands, flags, files, and symbols. Define patterns on first use. Name specific effects: "a column rename fails the build," not "schema changes can cause issues."

## Structure: Diátaxis

Choose one mode per document. Split and link other modes.

| Mode | Reader goal | What to write |
|---|---|---|
| Tutorial | Learn by doing | Name what they'll build. Give a visible result per step. Keep rationale brief and link details. |
| How-to | Complete a task | Name the task, prerequisites, and where commands run. Assume competence. Branch steps by situation. |
| Reference | Look up facts | Mirror the subject's structure. Give exact facts, inputs, defaults, outputs, and exceptions without advocacy. |
| Explanation | Understand why | Set scope. Explain constraints, history, alternatives, and decisions. Support opinions with evidence. |

## Sentences: developer style

Use "you" and present tense. Name the actor unless unknown or irrelevant. Lead with the common case. Put warnings and conditions before affected steps. Show successful output and relevant failures. Vary sentence length and openings. Skip announcements, buzzwords, filler, and "etc." Omit "please," "simply," "easy," and "quickly" in procedures.

Use one H1, no skipped levels, and sentence-case headings that make a point. Introduce parallel lists with complete sentences. Number sequences and bullet other lists. Use code font for literal symbols and commands, bold for UI labels, serial commas, and descriptive links.

## Instructions: Simplified Technical English

Give one instruction or thought per sentence. Aim for 20 words per instruction and 25 elsewhere. Write procedures as direct commands. Keep articles, cut needless `-ing` phrases, and use one term per action. Favor clarity over rules.

## Syntax: Global English

Place "only" and "not" beside what they modify. Break up noun stacks. Give each pronoun one clear referent. Don't use "this" or "which" for a whole clause. Keep verbs and links like "that" to resolve ambiguity. Repeat articles to clarify what "and" or "or" joins. Use one name per thing. Prefer periods to semicolons or dashes. Avoid slashes, optional plurals, idioms, metaphors, and Latin abbreviations in prose. Keep parentheticals grammatically complete.

## Korean technical terms

Apply only when writing or editing Korean.

- 영문 병기가 필요하면 용어가 처음 나올 때만 한글 옆에 원어를 적는다.
- 개발자들이 흔히 쓰는 API, SDK 같은 영어 전문용어는 억지로 번역하지 않는다.

## Deliver the writing

Apply [Unslop](../unslop/SKILL.md) without changing facts, code, quotes, or required format. Use real paths, project indentation, and project terms. Verify counts, file trees, and examples against the stated revision. Give the command to regenerate each derived count or tree.

Apply the clarity and sentence rules to PR descriptions and commit messages without forcing Diátaxis. Keep PRs readable in under a minute. Link logs, commit lists, and metrics instead of pasting them. Follow product rules for UI copy. Return the requested draft or scoped edit. Critique only on request.
