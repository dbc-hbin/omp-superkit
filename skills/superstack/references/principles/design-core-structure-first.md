# Design the core structure first

Before feature logic, trace each caller's reads and updates. Design core types and structures for dominant access patterns. Share the structure that owns a decision. Keep unrelated operations independent.

For shared state, trace a concurrent update. Separate owners if independent facts can overwrite each other. For a shared invariant, decide who enforces it. See [Separate before serializing shared state](separate-before-serializing-shared-state.md).

Remove obsolete code first. Build only needed prerequisites, such as a shared domain type and caller contracts before dependent features. Give each unit one purpose. Add CI, tests or scaffolding only for an observed dependency.

[Source and license](../../ATTRIBUTION.md).
