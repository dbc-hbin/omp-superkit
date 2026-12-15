# Make operations idempotent

For state changes subject to retry, replay or resume, trace one logical request from entry to every effect. Identify its stable identity, each commit owner and when the caller learns the outcome. A commit can succeed even if its acknowledgement is lost.

1. Compare authoritative and intended state. Apply only missing effects using an identity, idempotent operation or durable receipt the owner enforces. Writing receipts separately risks a crash between writes. Avoid automatic replay if you cannot tell whether the effect committed.
2. List interruptions that leave distinct states. For locks, temporary files, partial records and job claims, explain how retries distinguish abandoned work from live work and reconcile it. Replace files by atomic rename from a temporary file on the same filesystem where supported.
3. Contain test effects and count them at the real consumer, such as accepted queue jobs. Submit one logical request twice. Where feasible, interrupt at distinct commit boundaries, including partial completion and lost acknowledgement after commit. Retry with the same identity. Verify committed effects occur once and missing effects complete. Submit equal payloads with two independent identities. Both must take effect.

Name unverified boundaries when you cannot observe a consumer or interruption.

[Source and license](../../ATTRIBUTION.md).
