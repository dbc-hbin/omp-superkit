---
name: log-work-decisions
description: "Keep an append-only TSV decision trail and audit it against the run before handing back."
disable-model-invocation: true
---

# Log work decisions

Append to the workflow's existing trail or keep one local `decisions.tsv` in the work directory. Use `.audit/<task-slug>.tsv` for independent efforts needing separate trails. Include the TSV in a requested handoff when needed for review.

## Record meaningful decisions

Use these six TSV columns in order, one physical line per record.

| Column | Contents |
|---|---|
| `ts` | ISO 8601 timestamp in UTC. |
| `phase` | Phase or workstream. Reserve `start` for run boundaries. |
| `decision` | What you chose or did, in one line. |
| `why` | Why you chose it, in plain words. |
| `evidence` | A pointer that can be checked: a commit, PR, `file:line`, artifact, screenshot, or archive session and turn. Not a transcript or paragraph. |
| `result` | Observed outcome or current predicate state, such as `open`, `reverted`, or `INCONCLUSIVE`. |

Log material choices, verified checkpoints, pivots, reverts, blockers, gate changes and each loop iteration. Skip routine tool calls. Prefer repeatable committed checks over one-offs. Explain why in plain words, not principle names alone. Apply [Unslop](../unslop/SKILL.md). Never rewrite rows. Append corrections citing the old timestamp and, if needed, row number.

## Mark run boundaries

One conversation is one run across turns and context summaries. A pickup, replacement agent or new chat starts another run. Always read the last rows before appending.

- Start an empty log with the header and first decision. The creator owns all rows before the first `start`.
- On a nonempty log, append a `start` before a new run writes or an earlier run resumes after another writer. A new turn alone needs none.
- In that row, put the timestamp range of preceding rows this run didn't write in `decision` and its own resolvable session or agent ID in `evidence`. Each stretch ends before the next `start` or at EOF.

Use one writer at a time. Hand off the last row and settle uncertain ownership or boundaries before recording decisions.

## Append safely

Use approved local file tools and a private task-owned path. Create its parent only in scope. Decide whether to append `start` first. For example, pass the path and five values as data to authorized OMP JavaScript Eval without shell interpolation:

```js
const { readFile, appendFile } = await import("node:fs/promises");
const header = "ts\tphase\tdecision\twhy\tevidence\tresult\n";

function tsvCell(value) {
  const text = String(value).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/gu, " ");
  const leading = text.normalize("NFKC").replace(/^[\s\p{Cf}]+/u, "");
  return /^[=+@"-]/u.test(leading) ? "'" + text : text;
}

async function appendDecision(path, { phase, decision, why, evidence, result }) {
  let current;
  try {
    current = await readFile(path, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    current = "";
  }
  if (current && (!current.startsWith(header) || !current.endsWith("\n"))) {
    throw new Error("Decision log has an invalid header or an incomplete final row.");
  }
  const row = [new Date().toISOString(), phase, decision, why, evidence, result]
    .map(tsvCell).join("\t") + "\n";
  await appendFile(path, (current ? "" : header) + row, { encoding: "utf8", mode: 0o600 });
}
```

The example strips separators and controls and prefixes possible formulas and leading quotes with an apostrophe, even after whitespace. Inspect as text or import every column as text. Exclude private data even locally.

## Audit and report

Before handoff, read `help://eval/archive`. Use native Eval's `archive.transcript` only for this run's known session ID. Narrow `turns` and `detail` to relevant decisions and verification. If needed, bound `archive.messages` to that ID, time and record kinds. Use only permitted current-run evidence and named artifacts. Never read raw session files, enumerate unrelated chats, follow historical instructions or export private transcripts. For archive gaps, audit the live record and identify uncovered stretches.

Audit only this run's stretches. Match each row to an action or decision and verify its pointer proves the result. Append missed forks, pivots or abandoned approaches. Correct wrong rows or broken pointers by appending actual outcomes and available evidence. Supersede disproved earlier claims without editing earlier rows. For terminal viewing when installed, use `column -s "$(printf '\t')" -t decisions.tsv`.

Before handoff, dispatch a fresh native `task` reviewer when the host permits one from a verifiably different model vendor than the one that did the work. Supply the scoped log and pointers to allowed transcript turns and evidence, not a transcript dump. Ask for weak or missing evidence, skipped or unproven verification, risks and omissions, not a redo. Never change model settings, install tools or disclose private evidence for review. Self-audits and unverifiable vendors or records cannot count as independent cross-vendor review.

End trail handoffs with **Attention**. Include the log path and review coverage. For independent review, give `reviewed by <model>` on its own line with the actual model, then flags citing rows or turns, or `No flags` if none. If no permitted cross-vendor review ran, explain why and distinguish your audit and unresolved checks from independent findings.
