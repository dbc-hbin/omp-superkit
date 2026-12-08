# Attack the premise

When two distinct fixes rely on the same assumption and fail the same check, test the assumption before trying another fix that relies on it. Repeating an unchanged command or encountering unrelated failures does not establish this pattern.

1. Identify the attempts, their shared failing check and the premise both assumed. Write it as one falsifiable sentence.
2. Predict what would differ if the premise were false. Observe the failing input at the point where the predictions diverge. Reuse an existing trace if it distinguishes them. Split counts by the caller, input or state the premise predicts.
3. If the evidence contradicts the premise, find what consistently puts the failing cases on the losing side and trace that decision to its owner. If the premise holds, identify what the two fixes missed. If the evidence cannot distinguish the predictions, report the missing observation and leave that branch unresolved.

For example, a retry guard and a delay both leave two sends. Trace both sends for the same event ID. Two retry calls support the shared premise. A second call from a replay handler redirects investigation to ownership across the two handlers.

[Source and license](../../ATTRIBUTION.md).
