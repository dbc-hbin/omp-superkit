# Converge on a verified target

For a planned rewrite or migration, define the final contract and the phase boundaries where it must hold. State which private intermediate states may break, how far the break can reach and how to reverse it. Keep shared or delivered states usable where their contracts require it.

Keep high-signal checks for the paths under migration. A private step in an internal API cutover can temporarily leave callers on the old signature when the plan permits it. Avoid creating a shim solely for that intermediate step. At completion, run the relevant static and runtime checks through the affected callers and show that the target contract holds.

[Source and license](../../ATTRIBUTION.md).
