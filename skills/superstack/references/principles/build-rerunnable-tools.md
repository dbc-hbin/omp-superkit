# Build a rerunnable tool

For a nontrivial edit, migration, analysis or check, deliver the smallest reusable tool that performs or proves the work. Even a one-off can warrant a script, codemod or generator when a reviewer needs to reproduce the result. A couple of obvious edits can stay manual. Reuse an existing tool when it fits.

1. Complete one representative unit by hand. From the same starting state, run the tool on that unit and compare its result with the manual result.
2. Run the tool again on its own output. Check that it preserves the intended result and does not repeat effects.
3. Deliver the file with its invocation and what it proves. Keep it with the project when a lasting project artifact is in scope. For inspection-only work, use an existing tool or identify the reusable artifact that remains outside scope.

Prefer a deterministic tool for repeatable work. When independent judgment calls warrant delegation, put the shared recipe, scope and verification criteria in one project reference the workers read without editing.

[Source and license](../../ATTRIBUTION.md).
