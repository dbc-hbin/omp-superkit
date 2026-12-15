# Separate before serializing shared state

Before adding a lock or queue, trace readers and writers to the physical write unit. Which reads, decisions and writes can overlap? Workers replacing the same file share a target even when editing different fields.

- For independent facts, use separately writable keys, files, branches or objects. Combine them on read without another shared rewrite. Distinct targets without a shared invariant need no coordination.
- For a shared invariant, name the contested transition. Require every writer to protect the whole read, decision and write with a transaction, compare-and-swap, a single writer or enforced non-overlapping phases. Ordering instructions alone cannot enforce it.

Control the contested order at the write boundary. Inspect what the reader sees. Overlapping worker publications to separate keys must both survive. For a shared invariant, verify it holds and the loser gets its contracted result. For example, protect the last slot and show at most one claim succeeds. If you cannot exercise the overlap, report the schedule, storage guarantee and unverified outcome.

[Source and license](../../ATTRIBUTION.md).
