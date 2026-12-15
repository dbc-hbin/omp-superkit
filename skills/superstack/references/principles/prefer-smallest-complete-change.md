# Prefer the smallest complete change

Before refactoring or abstracting, name each caller's decision. Let the existing owner answer a shared question once and pass the result to callers. Use a flag if it suffices. Keep choices separate when valid answers can differ.

Prefer removing redundant layers, choices or signals before adding more. Check the requirement, clarity and supported contracts. Passing state through unrelated callers may cost more than duplication.

[Source and license](../../ATTRIBUTION.md).
