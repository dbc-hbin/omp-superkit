# Use the type system to enforce domain rules

Make impossible states, swapped values and unhandled variants compile errors.

- Give distinct meanings distinct types, even for primitives like order and user IDs. Validate once at creation.
- Parse external JSON, RPC payloads, CLI arguments, configuration, environment variables and database rows into domain types at the boundary. Casts and suppressions give no runtime guarantee. See [Validate system boundaries](validate-system-boundaries.md).
- Check explicit variants exhaustively so new cases cannot pass silently.
- Derive types from the owning schema.

For two distinct primitive arguments, check that the compiler rejects a swap and accepts correctly parsed values. See the [TypeScript language guide](skill://programming/references/typescript/README.md).

[Source and license](../../ATTRIBUTION.md).
