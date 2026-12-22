// SPDX-License-Identifier: MIT

export const EXPLICIT_TEST_ADDITIONS = "Prefer existing tests and direct execution for verification. Do not add or extend tests unless the user explicitly requests it or repository rules require it. Leave no temporary verification code in the repository.";

export const VERIFICATION_SCOPE = "Beyond required checks, benchmark or broaden verification only to resolve a concrete risk. For slow checks, prefer a smaller case that proves the same point without reducing coverage.";

export const TEST_DECISION = "Existing tests are the behavior of record: update those your change makes stale; one wrong before your change is a finding, not a test to edit green. The run proves the change: add a test only where the repository keeps tests for this behavior and a regression would otherwise pass unnoticed - sized like its neighbors, never restating the change.";
