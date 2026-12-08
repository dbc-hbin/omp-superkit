# Fix the root cause

Reproduce the symptom when practical. Trace its input or state back to the first wrong decision or missing handling, identify its owner and explain how it produced the failure. Where plausible causes imply different fixes, inspect the smallest runtime observation that distinguishes them. Use [Debugging](skill://debugging) for live instrumentation when needed.

Determine whether the triggering state is legitimate. If the owner's contract permits it, handle it where it broke. If a producer violated its contract, correct the producer. A guard, retry, clamp or discarded value can hide that violation. Where the cause is outside the project's control, identify the external constraint and distinguish an observable mitigation from a root fix.

Look for other occurrences of the same fault in scope. For a requested fix, exercise both the reported case and a legitimate neighboring case. For a diagnosis, report the causal chain. If an expensive investigation turned on one observation, identify the inexpensive signal that could expose it earlier.

[Source and license](../../ATTRIBUTION.md).
