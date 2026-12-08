# Make operations idempotent

Apply this decision to a state-changing operation that may retry, replay or resume after interruption. Trace one logical request from its entry point to every effect. Identify the request identity that survives attempts, the owner of each commit and the point where the caller learns the outcome. A lost acknowledgement can follow a successful commit.

1. Compare the authoritative current state with the intended state and apply only missing effects. Use an identity, an idempotent primitive or a durable receipt the effect owner can enforce. A receipt written separately from the effect can leave a crash gap. Avoid automatic replay where a missing result is indistinguishable from a completed effect.
2. Enumerate each interruption that could leave a different state. For locks, temporary files, half-written records and job claims, identify what distinguishes abandoned state from live work and how the next attempt reconciles it. For a file replacement, write a temporary file on the same filesystem and atomically rename it where supported.
3. Submit the same logical request twice and count effects at the real consumer. Interrupt at distinct commit boundaries where feasible, including a partially completed operation and a committed effect whose acknowledgement was lost. Retry with the same identity and verify committed effects occur once and missing effects complete. Submit two independent requests with equal payloads and distinct identities to check both take effect.

Use a test surface that contains the effects. For a queue submission, count accepted jobs for the replay and independent requests. If the consumer or an interruption cannot be observed, identify the unverified boundary.

[Source and license](../../ATTRIBUTION.md).
