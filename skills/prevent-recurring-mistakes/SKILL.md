---
name: prevent-recurring-mistakes
description: "Use when asked to prevent a mistake from recurring or when the same mistake is observed in at least two cases. Enforce the invariant at its owner and check a real bad case against a comparable valid one."
disable-model-invocation: true
---

# Prevent recurring mistakes

An explicit prevention request needs one real counterexample. Otherwise cite at least two distinct observed cases violating the same invariant for the same reason, from code, history, reviews or regressions. Repeated reports of one incident and similar symptoms with different causes don't count. Without that evidence, stop.

For a scoped audit, check relevant commits, reverts, reviews, agent instructions and workaround comments. Group by invariant and cause, not wording. Prioritize frequent proven classes and separate their fixes. Don't expand a single correction into a repository audit.

1. Trace a real bad input or change through callers to the first decision that permits it. Identify its owner, the invariant and supported behavior to preserve.
2. Choose the highest level that prevents the mistake at its source with the smallest change:
   - **Architecture:** Give callers one route. Remove duplicate decisions, exposed internals, manually synchronized sources and copyable obsolete paths.
   - **Types:** Use a type or constructor that makes the bad state unrepresentable.
   - **Lint or CI:** If misuse compiles, reject the exact pattern and name the correct file, type or API. For historical cases outside scope, you may block additions without weakening existing gates and report remaining debt. Exceptions require project policy, one-line scope, a reason, expiry and human approval.
   - **Tests:** Check observable behavior earlier levels can't enforce. Reuse owner tests. Fix ineffective or internals-only assertions, removing them only as the [testing contract](../programming/references/testing/README.md) permits.
   - **Guidance:** Document judgment calls last. Instructions alone don't prevent recurrence.
3. For implementation, show how the real bad case passed or failed too late before. Prove it's now impossible, rejected for the intended reason or caught by the owner check. Show the closest valid case still passes the same boundary with supported behavior intact. For CI gates, run the same check locally and in any authorized CI run and report which ran. Stop there without pursuing unrelated classes.

If asked to update the instruction inventory, map retained rules to enforcement or label them judgment-only. Drop guidance made redundant by enforced invariants. Never duplicate rules or automatically persist corrections. Report each class, evidence, chosen level and why higher levels didn't work.

For retrospectives or proposals, recommend the enforcement point and bad and valid cases without editing. If proof cannot run within scope, distinguish missing checks from demonstrated prevention.

**Use:** CSV and JSON imports both accepted empty recipient lists that failed at dispatch. Reject empty lists in the shared parser. Have dispatch consume the parsed nonempty type. Replay an actual empty list and a comparable nonempty one. Check rejection at import and successful delivery respectively. For explicit prevention, the CSV case alone suffices if the trace confirms that owner.

**Do not use:** Two log lines describe one broken import. If asked only to fix it, use the ordinary bug-fix workflow. The lines neither prove recurrence nor authorize instruction edits.

## Source

Adapted from pstack's `correct`; see [Superstack attribution](../superstack/ATTRIBUTION.md).
