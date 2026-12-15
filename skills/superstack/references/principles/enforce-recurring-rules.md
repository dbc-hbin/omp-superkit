# Enforce recurring rules

When an instruction repeats or a correction recurs, name the invariant and the decision that can violate it. Where feasible, enforce it at its owner with a type, lint rule, metadata flag, runtime check or script.

Exercise a real violation and a comparable valid case on the affected path. Once enforcement distinguishes them, remove the redundant instruction. Keep judgment calls explicit with a concrete failure example.

For requests to investigate or prevent recurrence, use [Prevent recurring mistakes](skill://prevent-recurring-mistakes).

[Source and license](../../ATTRIBUTION.md).
