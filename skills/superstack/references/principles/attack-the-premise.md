# Attack the premise

If two distinct fixes share a premise and fail the same check, test that premise before relying on it again. Unchanged reruns and unrelated failures don't count.

1. Name both attempts and the failing check. State their premise in one falsifiable sentence.
2. Predict what would change if false. Observe the failing input where predictions diverge. Reuse a decisive trace if available. Split counts by the predicted caller, input or state.
3. If false, find what consistently separates failures and trace that decision to its owner. If true, identify what both fixes missed. If inconclusive, report the missing observation and leave that branch unresolved.

A retry guard and a delay both leave two sends. Trace both for one event ID. Two retry calls support the premise. A replay handler making the second call points to ownership across handlers.

[Source and license](../../ATTRIBUTION.md).
