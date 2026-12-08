# Verify at the real consumer

Choose an observation that directly answers the claim. Inspect a diff to verify an edit exists, run a feature to verify its behavior, and read a saved value through the consumer that will use it. File modification times, cached output, self-reports or a clean compile cannot establish runtime behavior.

If a check fails, first confirm that the observation method measures the intended path. Script a deterministic comparison when it makes the result reproducible, and keep the evidence available to the reviewer. Retain a durable audit trail when the work calls for one. Identify any consumer or outcome that could not be checked. Use [Review work](skill://review-work) for a requested completed-work gate.

[Source and license](../../ATTRIBUTION.md).
