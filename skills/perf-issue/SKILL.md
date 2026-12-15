---
name: perf-issue
description: "Diagnose a reported slowdown or regression on the real workload, and verify a fix when requested. Use hillclimb for sustained optimization."
disable-model-invocation: true
---

# Perf issue

Trace the reported workload. For measurement alone use the [benchmark checklist](../debugging/references/methodology/benchmark-checklist.md), for an artifact alone use [recorded trace forensics](../debugging/references/trace-forensics.md), and for sustained improvement on one metric use [Hillclimb](../hillclimb/SKILL.md). For diagnosis alone, do not implement a fix.

## Capture and explain the baseline

1. Reproduce on the real consumer with the smallest representative workload. Record the launcher, build, runtime, inputs, timed boundary and other conditions needed to repeat it. Use the matching [Debugging](../debugging/SKILL.md) control or instrumentation procedure. Save the raw artifact. Vet the baseline with the checklist before planning, and vet every number used to judge the fix. Profile separately if tracing distorts timings.
2. Trace the limiting interval or stack to its source owner. Explain the slowdown and what would confirm each hypothesis. Source alone cannot prove a ceiling, runtime cause or speedup. If reproduction fails or the trace covers the wrong path, report the gap instead of tuning a proxy.

## Performance mantras

Consider the cheapest change first, in this order:

1. **Don't do it.** Remove work whose result no consumer uses.
2. **Do it, but don't do it again.** Reuse a result when its validity holds.
3. **Do it less.** Reduce the amount or frequency of the work.
4. **Do it later.** Defer it until it is actually needed.
5. **Do it when they're not looking.** Move it off the path the user is waiting on.
6. **Do it concurrently.** Overlap independent work without changing its contract.
7. **Do it cheaper.** Reduce the cost of the work that remains.

Stop at the first verified fix that meets the target.

## Verify each attempt and hand back

Plan one fix from the trace. Use [Design code architecture](../design-code-architecture/SKILL.md) before changing a contract or state owner across a function boundary. Delegate bounded implementation when useful. The lead owns measurement, diff review and verdict. Inspect the diff and verify each attempt under [Sequence verifiable units](../superstack/references/principles/sequence-verifiable-units.md) before the next attempt.

Trace the same workload on the same consumer after the fix. Use the format's tools to compare matching intervals, stacks or counters. Link reduced comparisons to the originals. Compare vetted timings, check for equivalent successful work, run applicable regression checks and say whether the limiter moved. Less successful work, wrong paths, incomparable runs and inconclusive evidence cannot prove a fix.

For diagnosis alone, stop with the baseline, supported mechanism and evidence. For a fix, report workload, baseline, post-fix value and delta with units, observed limiter, both trace paths and failed or inconclusive checks. For a requested PR, include the primary measurement and links in the body and apply [PR verification](../verify-pull-requests/SKILL.md).

Use OMP's live tool, role, model and approval contracts. The request determines whether measurement, implementation or publication is authorized.

Source: [pstack Perf issue at `c3fd8951`](https://github.com/backnotprop/pstack/blob/c3fd8951cf011a176f0885005688110bc66e4f8d/skills/poteto-mode/playbooks/perf-issue.md). [Attribution and license](../superstack/ATTRIBUTION.md).
