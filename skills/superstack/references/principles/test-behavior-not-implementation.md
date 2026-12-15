# Test behavior through the public interface

Use a concrete input at the public entry point. Derive the expected return, error, readable state or external effect from the requirement. Judge assertions against two changes.

- Return a wrong value or skip or duplicate an effect. The test should fail. Watch for loose assertions, expectations computed by the code under test and checks of the fixture itself.
- Refactor without changing observable behavior. The test should pass. Helper call counts and intermediate state usually tie tests to one implementation.

What a service receives can be contractual. Pair required and forbidden effect cases. Check the error type callers use and exact wording when contractual.

When rewriting or removing assertions, preserve coverage of supported behavior under the [programming testing contract](skill://programming/references/testing/README.md).

[Source and license](../../ATTRIBUTION.md).
