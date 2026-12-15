# Subtract before you add

Before editing code, tests or behavior-bearing configuration, trace the requirement through affected callers to its owner. For defects, find the first wrong decision. If plausible causes need different fixes, get evidence that distinguishes them before choosing.

Take the first option that meets the whole contract.

1. **Remove.** Check consumers first. Remove the cause and anything it makes obsolete before replacing it where possible. Look for dead code, redundant state, duplicate handlers and obsolete paths.
2. **Reuse.** Look for existing behavior under other names too.
3. **Correct in place.** Fix the owner for all affected callers.
4. **Add only what's missing.** For a new guard, retry, fallback, flag, layer or dependency, explain why simpler choices fail. Keep externally constrained mitigations observable.

Remove a duplicate registration that fires two requests. Keep validation for malformed input at real trust boundaries. Exercise the original and nearest supported cases. Reconsider if evidence contradicts the approach or the patch outgrows it.

Apply the same order to prompts. Cut redundant instructions and templates. Migrate consumers before deleting references with no unique guidance. For requested evidence on removing instructions, use [Audit agent guidance](skill://audit-agent-guidance).

[Source and license](../../ATTRIBUTION.md).
