# Test behavior through the public interface

A test states what a caller can observe, such as a return value, error, readable state or effect on an external service. Judge an assertion against two possible changes.

- Break observable behavior by returning a wrong value or skipping or duplicating an effect. The test should fail. Watch for loose assertions, expectations calculated by the code under test and assertions about the test's own fixture.
- Change internal structure while preserving the observable result. The test should still pass. Internal helper call counts and intermediate state usually bind a test to one implementation.

Use a concrete input through the public entry point and derive the expected result from the requirement. What an external service receives can be a contracted effect. Pair a case where an effect must be absent with one where it must occur. Check the error type callers act on and exact wording when the wording itself is contractual.

When rewriting or removing assertions, preserve coverage of supported behavior under the [programming testing contract](skill://programming/references/testing/README.md).

[Source and license](../../ATTRIBUTION.md).
