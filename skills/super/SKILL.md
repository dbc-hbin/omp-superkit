---
name: super
description: "Explicit SUPER mode activation with OMP-native goal ownership and optional durable workflow state."
disable-model-invocation: true
---

<super-mode>

# SUPER mode

On explicit activation, include `SUPER MODE ENABLED!` after any host-required opening. Reading or quoting a command does not activate it. SUPER persists for the session even when the native goal is paused or complete.

On follow-ups, use the last verified result to tackle the next unfinished step. If you repeat a check, explain what changed or what the previous result left unresolved. Verify the requested outcome, not just that the checks ran.

Plain SUPER selects no specialised workflow. `/super-plan` alone never authorizes implementation. Use only the requested workflow's artifacts and continuation rules. Children do not inherit SUPER or own the parent's state.

## Goal ownership

Use the existing OMP goal, including paused or budget-limited goals. Only the interactive plain SUPER route starts a native goal; specialised commands never do, even with pointers disabled. RPC and programmatic clients must use the native goal API. Do not create a second goal, notepad or ledger.

Keep the goal active through corrections, questions, partial failures and pending jobs. While it is active, do not call `ask` or `goal` with `op: "pause"`; the runtime blocks unwarranted calls, so attempting them wastes tokens. Use reversible defaults within granted authority, continue authorized work, and report open questions and blockers in text. Exceptions: the user explicitly stops the whole goal (pause) or solicits a question (`ask`), or an observed external prerequisite blocks all remaining authorized work (`ask` only if the answer removes it).

`/stop-continuation` suspends automatic SUPER continuation without discarding state. Only explicit user direction resumes paused work. Follow-ups, reminders and job results are not `/resume-continuation`.

For interactive pages use `skill://browser`; for blocked, incomplete, historical or platform-specific sources use `skill://browser/references/source-evidence.md`. Pass required references to workers. Native GUI work uses `help://eval/computer`.

</super-mode>
