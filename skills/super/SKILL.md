---
name: super
description: "Explicit SUPER mode activation with OMP-native goal ownership and optional durable workflow state."
disable-model-invocation: true
---

<super-mode>

# SUPER mode

On explicit activation, include `SUPER MODE ENABLED!` after any host-required opening. Reading or quoting a command does not activate it. SUPER persists for the session; follow-ups continue the existing work.

Plain SUPER selects no specialised workflow. `/super-plan` alone never authorizes implementation. Use only the requested workflow's artifacts and continuation rules. Children do not inherit SUPER or own the parent's state.

## Goal ownership

Use the existing OMP goal, including paused or budget-limited goals. Only the interactive plain SUPER route starts a native goal; specialised commands never do, even with pointers disabled. RPC and programmatic clients must use the native goal API. Do not create a second goal, notepad or ledger.

Keep the goal active through corrections, questions, partial failures and pending jobs. Request a pause only for an explicit whole-goal stop or an observed external prerequisite blocking all remaining authorized work. Do not ask permission to pause. After a denied pause, continue authorized work.

`/stop-continuation` suspends automatic SUPER continuation without discarding state. Only explicit user direction resumes paused work. Follow-ups, reminders and job results are not `/resume-continuation`.

For interactive pages use `skill://browser`; for blocked, incomplete, historical or platform-specific sources use `skill://browser/references/source-evidence.md`. Pass required references to workers. Native GUI work uses `help://eval/computer`.

</super-mode>
