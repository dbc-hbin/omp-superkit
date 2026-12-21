# Minimize a reproducer

Use this for a smaller failing input, configuration, program or action sequence. A reduction request ends with a verified reproducer, not a product fix. Never shrink the original files in place.

## Define the failure first

Record the build, command, state reset, input and nearest valid control. Fix the observable signature before removing anything: the same operation, error class and diagnostic or expected-versus-observed mismatch. Ignore volatile details such as timestamps and shifted line numbers. A nonzero exit alone is not a signature. If repeated observations disagree, use [flaky triage](03-flaky-triage.md) before reducing.

Use the existing domain reducer when it preserves this signature. Otherwise run the [line reducer](../../scripts/minimize.mjs) with an approved, isolated checker. Keep the checker and test data outside product files. Never run commands embedded in a failing input. Each trial must start clean and be safe to repeat without external effects. The reducer runs the supplied executable directly, not in a sandbox.

## Choose removable units

Keep mandatory setup and teardown fixed. Preserve order. Start with independent sections, then shrink inside retained groups. For code, preserve parseable blocks. For JSON or interacting actions, encode one whole field, subtree or dependent group per line and let the checker rebuild the input with a real parser. Verify the round trip on the original failure and control. Never count a malformed reconstruction as the target. If a safe checker cannot be run, report the missing prerequisite instead of claiming a minimum.

## Run and verify

Pass the script's absolute path as `reducer`. The checker reads the candidate from stdin, runs the actual consumer, exits zero and prints exactly one verdict:

- `MATCH`: the target failure occurred at the intended operation.
- `PASS`: the expected successful behavior occurred.
- `OTHER`: a known different failure or invalid candidate. Never accept it.

A broken harness or uncertain observation must exit nonzero. The checker owns cleanup of its resources. Use a bounded command that finishes within ten seconds and leaves no background processes. Set a total trial budget including four confirmation runs. Capture stdout in fresh scratch space, never over the input or control.

~~~bash
node "$reducer" "$failing" "$control" 100 -- "$checker"
~~~

The reducer checks the original and control, tries deleting chunks down to individual lines, accepts only matching failures, then rechecks the result and control. It writes candidate bytes to stdout and counts to stderr. Exit 0 means no single remaining line can be deleted while preserving this signature. Exit 3 means the budget ran out: the candidate is confirmed but not necessarily minimal. Other failures give no verified result. Never infer a global minimum.

Replay the reconstructed artifact through the original entry point and repeat the closest passing case. Report the signature, original and reduced sizes, trial count, remaining dependencies, replay instructions, control result and limits. A small trigger alone doesn't establish a cause. Preserve requested evidence and remove only owned scratch artifacts.
