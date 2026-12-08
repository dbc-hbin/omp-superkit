# Model the domain

When another branch or synchronized boolean repeats a domain assumption, list the legal states, transitions and access patterns. Choose a representation that encodes them once and rules out invalid combinations.

Use a state machine or discriminated union for phases, a type for values that travel together, a registry for dispatch, a reducer for shared transitions, or an index or queue when the access pattern warrants it. Check that callers lose branches or impossible states. Keep simple local code when a new type or layer would only add indirection.

[Source and license](../../ATTRIBUTION.md).
