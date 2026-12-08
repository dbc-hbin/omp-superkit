# Prefer the smallest complete change

When refactoring or considering a new abstraction, identify the decision each caller needs. If callers answer the same question, let its existing owner answer it once and pass the result where needed. A simple flag is enough when it expresses the whole decision. Keep independent choices separate when their answers can legitimately diverge.

Prefer removing a redundant layer, choice or signal before adding one. Check that the smaller change meets the requirement and preserves clarity and supported contracts. Threading extra state through unrelated callers can cost more than the duplication it removes.

[Source and license](../../ATTRIBUTION.md).
