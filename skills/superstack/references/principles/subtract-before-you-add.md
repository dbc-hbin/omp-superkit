# Subtract before you add

Before editing code, tests or behavior-bearing configuration, trace the requirement through the affected callers to its owner. For a defect, locate the first wrong decision. If plausible causes would require different fixes, obtain the observation that distinguishes them before selecting a change.

Choose the first option that fully satisfies the required contract.

1. **Remove.** Check the consumers of dead code, redundant state, duplicate handlers and obsolete paths. Remove what causes the problem or becomes unnecessary, before constructing the replacement where possible.
2. **Reuse.** Search for the behavior already present, including under a different name.
3. **Correct in place.** Change the existing owner so callers inherit the fix.
4. **Add what is missing.** When a new guard, retry, fallback, flag, layer or dependency is necessary, identify which simpler choice fails and why. Keep any externally constrained mitigation observable.

For example, remove a duplicate registration at its owner if two handlers fire the same request. Keep validation for malformed input that can arrive at a real trust boundary. Exercise the original case and the nearest supported case. Revisit the choice when evidence invalidates the approach or the patch grows beyond it.

Use the same test for prompt changes. Cut redundant instructions and templates. Migrate consumers before deleting a reference that carries no unique guidance. Use [Audit agent guidance](skill://audit-agent-guidance) when the request calls for evidence about removing agent instructions.

[Source and license](../../ATTRIBUTION.md).
