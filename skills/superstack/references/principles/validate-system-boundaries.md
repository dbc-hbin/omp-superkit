# Validate system boundaries

At CLI, configuration, network, external API or framework boundaries, parse input into domain types, narrow types and handle errors. Keep transport types out of public domain APIs. Leave authorization and business rules with their owners.

Is this a boundary? Drop checks for guarantees an earlier parser already established. Identify pure logic. Keep effects in a thin adapter that passes parsed values to pure functions.

[Source and license](../../ATTRIBUTION.md).
