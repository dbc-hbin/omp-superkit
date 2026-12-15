# Converge on a verified target

For a rewrite or migration, define the final contract and when each phase must meet it. State which private steps may break, how far failures can spread and how to reverse the breakage. Keep shared and delivered states usable as required.

Keep focused checks on migrating paths. If the plan permits, private internal callers can temporarily use the old signature. Avoid a shim just for that step. Finish with relevant static and runtime checks through affected callers to show the final contract holds.

[Source and license](../../ATTRIBUTION.md).
