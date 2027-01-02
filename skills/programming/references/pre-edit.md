# Pre-edit decision

Use this before editing code, tests, or configuration that changes behavior. Do not apply it to a read-only review or plan. Revisit the decision before the next edit if a new observation invalidates the approach or the patch grows beyond it.

For features, behavior or contract changes, and cross-module refactors, read [spec-driven-development](skill://spec-driven-development) once if available. Skip it for routine fixes and mechanical edits.

1. Identify the behavior to preserve or change. Read the owning code, affected callers, and existing checks. For a defect, trace the triggering input or state to the first incorrect decision; if plausible causes imply different fixes, use the smallest observation that distinguishes them.
2. Prefer removing the cause or obsolete machinery. Otherwise reuse the existing owner, then correct that owner in place. Add only what's still missing. Before adding a guard, retry, special case, flag, layer, or dependency, identify which simpler options would fail and why. Keep unrelated cleanup out of scope; don't remove supported behavior or necessary boundary checks.
3. Identify the original case and the nearest valid or contrasting case that must still work. Use the existing consumer check where it can distinguish them. For a requested change, record the evidence after verification and say what was not run. For a read-only task, leave the files untouched.

Report the concrete choice this procedure changed or confirmed and its evidence in the reply or existing handoff. Omit a routine checklist recital.
