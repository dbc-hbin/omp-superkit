# Model the domain

When branches or synchronized booleans repeat a domain assumption, list legal states, transitions and access patterns. Encode them once and exclude invalid combinations.

Consider a state machine or discriminated union for phases, one type for related values, a dispatch registry, a reducer for shared transitions or an index or queue for access. Check that callers lose branches or impossible states. Keep local code if a new type or layer only adds indirection.

[Source and license](../../ATTRIBUTION.md).
