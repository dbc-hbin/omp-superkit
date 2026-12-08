# Separate before serializing shared state

Before adding a lock or queue, trace each reader and writer to the physical write unit. Identify which read, decision and write can overlap. Two workers replacing the same file still share a write target even if they change different fields.

- For independent facts, publish to separately writable keys, files, branches or objects. Combine them at the reader and check that aggregation does not introduce another shared rewrite.
- For a genuinely shared invariant, state the contested transition. Cover its read, decision and write with a mechanism every writer participates in, such as a transaction, compare-and-swap, a single writer or enforced non-overlapping phases. Instructions about ordering alone cannot enforce the invariant.
- Exercise the contested interleaving by controlling the order at the write boundary. Inspect the final reader-visible state. Both independent facts must survive, or the shared invariant must hold and the losing caller must receive its contracted result. If the interleaving cannot be exercised, state the schedule, the storage guarantee and the unverified outcome.

For example, give independent worker results separate keys and check that an overlapping publication leaves both visible. For two workers claiming the same last slot, protect that transition and show at most one claim succeeds. Distinct targets without a shared invariant need no coordination.

[Source and license](../../ATTRIBUTION.md).
