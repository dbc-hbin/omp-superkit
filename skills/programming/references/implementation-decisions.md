# Programming implementation decisions

Use the relevant section at the decision, not as a checklist for every edit. These procedures do not grant authority to rewrite the product, add dependencies, or change callers outside scope.

## Compare design ownership

State the existing contracts and the decision that would move. Compare keeping and correcting the current owner with a materially different shape. For a recurring workaround, trace the common constraint and include a design that removes it rather than adding a third workaround. Show who owns data and lifecycle, which callers and failure paths change, what can migrate or be removed, and what experiment distinguishes the designs. Choose the smallest design that owns the rule once and preserves supported behavior. A local implementation change does not need a design document.

## Boundaries and types

Parse and normalize untrusted input at the adapter into a typed value with named invariants. Reject invalid or incompatible input there, preserving valid input and error behavior; do not trust a cast or duplicate validation downstream. Pass effectful dependencies such as time and I/O from the edge. At a public or persisted boundary, use the [change-risk review](../../review-work/references/change-risk.md) as well.

Give distinct concepts distinct types. Use constructors when their checked result removes impossible states, and tagged cases when legal variant data or transitions differ. A model can earn its place in one stateful owner when it removes repeated branches or impossible states; leave clear local logic alone. Keep legal empty collections or other supported states legal. Use the language reference for implementation details.

## Prevent a recurring mistake

Use this only on explicit prevention intent or distinct observed incidents sharing an invariant and cause. Name the real violation, a comparable valid case, the supported behavior, and the owner where the violation first becomes possible. Prefer eliminating the unsafe path or making the bad state unrepresentable; when neither works, use a precise lint/CI gate or an owner regression test. Guidance alone does not enforce anything. If authorized to implement, show the bad case is prevented for the intended reason and the valid case still passes. In a read-only retrospective, propose the owner and the bad and valid cases without writing or implementing the proposal.

## Retry, replay, or resume a write

Name the operation and retry identity separately from its attempts. Trace each distinct durable-effect and acknowledgment boundary and what happens after an interruption or racing attempt there. Reuse atomic ownership or a supported upstream idempotency key rather than guessing based on an error or a local check-then-write. Define what duplicate and conflicting requests return; make an unknown outcome observable when the effect cannot safely be repeated. Check the normal case and each distinct replay gap at the consumer, including a committed effect with a lost acknowledgment. Verify that independent requests with equal payloads still have independent effects.

## Concurrent writers

Identify the shared target, writers, and invariant. First separate independent outputs or give the common decision one owner. If multiple writers truly must serialize, use the narrowest mechanism that covers all of them and protects the whole read/modify/write contract, including failure and cancellation. Do not lock unrelated work. Prove a conflicting interleaving is safe and independent work still runs without that coordination.

Report the concrete choice and its evidence or missing check in the existing result format. See [source attribution](../../superstack/ATTRIBUTION.md).
