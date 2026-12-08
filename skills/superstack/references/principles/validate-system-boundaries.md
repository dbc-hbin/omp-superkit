# Validate system boundaries

At a CLI, configuration, network, external API or framework boundary, parse raw input into domain types, narrow the types and handle errors there. Keep transport types out of the public domain surface. Carry the established guarantees into the application while keeping authorization and business invariants at their owners.

Ask whether the data is crossing a boundary here. If an earlier parser already established this guarantee, drop the redundant check. Then ask which logic can run as a pure function. Let a thin adapter perform effects and call that function with parsed values.

[Source and license](../../ATTRIBUTION.md).
