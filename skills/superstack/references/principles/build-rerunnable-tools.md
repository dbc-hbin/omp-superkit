# Build a rerunnable tool

For nontrivial edits, migrations, analyses or checks, deliver the smallest reusable tool that performs or proves the work. Prefer deterministic tools and reuse one if it fits. A few obvious edits can stay manual. Even a one-off may need a script, codemod or generator for reproducible review.

1. Complete a representative unit by hand. Run the tool from the same starting state and compare results.
2. Rerun on its output. Verify the result holds without repeated effects.
3. Deliver the file, invocation and what it proves. Keep it in the project when in scope. For inspection only, use an existing tool or name the reusable artifact outside scope.

When delegating independent judgments, give workers one read-only project reference with the shared recipe, scope and verification criteria.

[Source and license](../../ATTRIBUTION.md).
