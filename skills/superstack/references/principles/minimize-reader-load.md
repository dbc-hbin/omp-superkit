# Minimize reader load

Trace two questions a new reader would ask. Where does this value come from? What can change it? Count the layers a reader must cross and the mutable state they must remember.

Inline one-caller wrappers, adapters and pass-through methods that only forward. Keep a layer that owns a contract, effect or boundary. Return values where possible, keep state local to the smallest owner and derive values instead of synchronizing copies. Establish each invariant at its boundary.

Give a new reader about 30 seconds to answer the two questions. If either answer is hard to find, remove a forwarding layer or narrow the state that obscures it.

[Source and license](../../ATTRIBUTION.md).
