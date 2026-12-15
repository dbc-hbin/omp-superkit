# Minimize reader load

Where does this value come from? What can change it? Count the layers to cross and mutable state to remember.

Inline one-caller wrappers, adapters and methods that only forward. Keep layers that own contracts, effects or boundaries. Return values where possible. Keep state with its smallest owner, derive values instead of syncing copies and establish invariants at boundaries.

Give a new reader 30 seconds to answer both questions. If either is hard, remove a forwarding layer or narrow the state.

[Source and license](../../ATTRIBUTION.md).
