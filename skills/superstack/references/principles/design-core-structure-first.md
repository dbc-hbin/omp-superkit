# Design the core structure first

Before writing feature logic, trace how each caller will read and update the data. Choose core types and structures for the dominant access patterns. Share the structure that owns a decision while keeping unrelated operations independent.

For state shared between actors, trace a concurrent update. If independent facts can overwrite one another, separate their owners. If the actors must maintain one invariant, establish who enforces it. See [Separate before serializing shared state](separate-before-serializing-shared-state.md).

Remove obsolete code, then build the prerequisites each later phase actually uses. For example, settle a common domain type and its caller contracts before implementing features that depend on it. Keep each unit single-purpose and introduce CI, tests or scaffolding only for an observed dependency.

[Source and license](../../ATTRIBUTION.md).
