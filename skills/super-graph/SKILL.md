---
name: super-graph
description: "Persists a phase's dependency graph, file handoffs and recovery ledger. Activate explicitly for super-graph or a requested task DAG."
disable-model-invocation: true
argument-hint: "<task>"
metadata:
  short-description: Dependency-graph state for child agents
---

# SUPER Graph

Use only for an explicit SUPER Graph or task DAG request. Bare SUPER does not activate it. [OMP](../super/references/omp-contract.md) executes the work; the lead maintains the graph and its evidence.

## Run identity and ownership

One run covers one checkpointed phase. Reference the owning goal, phase and evidence paths. For a standalone run, record the objective, acceptance criteria and stop condition once in the durable goal or, if absent, a `# Goal` block.

Create or reopen `doc/super-graph/<run-id>/`:

- `graph.json` holds the current definition and node states.
- `ledger.jsonl` is the append-only history of attempts, evidence, transitions and revisions. Resume in place.

Graph shape (optional fields marked `?`):

```text
{
  key, name, phase, status, ownerSession?,
  nodes: [{
    id, revision, task, solutionSpace, agent?, requestedTier?, resolvedModel?,
    dependsOn, status, attempt, handle?, artifact?, verdict?
  }]
}
```

The key identifies the run for resume; it does not prevent duplicate launches. Routing fields describe observed OMP assignments, not dispatch options. Record a resolved model only when observed.

## Dependencies and handoffs

Read the [graph and handoff contract](references/planning.md) before defining the graph. Include known stages, even if their inputs arrive later. Add newly discovered work to this run; start a new run only for a new phase.

Reject duplicate ids, missing dependencies, cycles, unordered conflicting writes and gaps in verification coverage. An edge orders a consumed output or a shared write. A node is ready only after all its dependencies have verified outputs and it has no unsettled attempt. Hold consumers of unresolved outputs and conflicting writers, not unrelated branches.

Record each [attempt](references/planning.md#attempt-record) before dispatch. Complete the phase only when its [final verdict](references/planning.md#verification) is recorded in the owning checkpoint.

## Recovery and resume

After compaction, session switch or restart, read both files and [reconcile ownership and evidence](references/planning.md#reconciling-after-resume) before acting. For terminal runs, report saved acceptance or cancellation/cleanup evidence on status or resume without reopening. Resume paused work only on current user direction.

- **Revision:** Record the changed definition and reason. Invalidate that node and its transitive dependents only. Preserve prior receipts and settle stale writers before replacement. Late results cannot satisfy a newer revision.
- **Replacement:** Allow one authorized replacement per logical node (two attempts total), only after a failed or interrupted attempt has settled and partial effects are accounted for. Use the recorded inputs and failed check. Cancellation never implies replacement.
- **Blocked:** When no safe work remains, record affected nodes, attempts, missing proof or ownership and the decision needed. Mark the phase blocked. Exhausted attempts require explicit user-directed recovery.
