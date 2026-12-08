# Use the type system to enforce domain rules

Make the compiler reject impossible states, interchangeable-looking values with different meanings, and unhandled variants.

- Give semantically different primitives distinct types, such as an order ID and a user ID. Validate once when creating them.
- Parse external JSON, RPC payloads, CLI arguments, configuration, environment variables and database rows into domain types at their boundary. A cast or suppression cannot establish a runtime guarantee. See [Validate system boundaries](validate-system-boundaries.md).
- Use explicit variants with an exhaustiveness check so a newly added case cannot pass silently.
- Derive types from the schema that owns the shape.

For a function accepting two semantically distinct primitives, verify that the compiler rejects swapped arguments and accepts correctly parsed values. See the [TypeScript language guide](skill://programming/references/typescript/README.md) for language-specific techniques.

[Source and license](../../ATTRIBUTION.md).
