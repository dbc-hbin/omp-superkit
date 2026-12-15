# Fix the root cause

Reproduce when practical. Trace the triggering input or state to the first wrong decision or missing case. Name its owner and explain the failure. If plausible causes need different fixes, find the smallest runtime observation that separates them. Use [Debugging](skill://debugging) for live instrumentation as needed.

- Valid state: handle it where it broke.
- Producer contract violation: fix the producer. Guards, retries, clamps or dropped values can hide the fault.
- External cause beyond your control: name the constraint. Distinguish an observable mitigation from a fix.

Check for the same fault elsewhere in scope. For diagnosis, report the causal chain. For a requested fix, exercise the reported case and a valid neighbor. If one observation resolved a costly investigation, name a cheap signal for earlier detection.

[Source and license](../../ATTRIBUTION.md).
