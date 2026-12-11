# Enforce recurring rules

When an instruction appears a second time or a correction keeps recurring, name the invariant it protects and find the decision that can violate it. Encode that invariant at its owner with a type, lint rule, metadata flag, runtime check or script where feasible.

Exercise one real violation and a comparable valid case. Once the mechanism reaches the affected path and distinguishes them, remove the instruction it made redundant. Keep guidance that still requires judgment and make the judgment visible with a concrete failure example.

For a request to investigate or prevent a recurring mistake, use [Prevent recurring mistakes](skill://prevent-recurring-mistakes).

[Source and license](../../ATTRIBUTION.md).
