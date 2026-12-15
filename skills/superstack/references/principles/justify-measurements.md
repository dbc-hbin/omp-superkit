# Justify a measurement

Before collecting data, record the decision, what result would change it and the noise floor. If comparable runs vary more than the apparent effect, report the difference as unresolved.

For performance, follow the [benchmark checklist](skill://debugging/references/methodology/benchmark-checklist.md). What prevents doubling the result? Use in-run profiles or counters to identify the limiting resource or path.

For evals, verify task completion in every trial, a consistent gap across relevant trials and models, and a meaningful scenario. Use run evidence to exclude errors, skipped or cached work, untested paths, an untuned arm, noise and cases too small to matter.

Report run count, spread, observed limiter and remaining explanations. Audit existing results read-only with [Eval integrity](skill://eval-integrity). Scope new runs separately.

[Source and license](../../ATTRIBUTION.md).
