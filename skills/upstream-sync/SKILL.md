---
name: upstream-sync
description: "Compare a pinned upstream, its next revision and a local port. Select changes to adopt or adapt without losing local behavior. Apply only requested ports."
disable-model-invocation: true
---

# Select upstream changes for a local port

Use this when maintaining a fork, vendored component or adapted workflow. A comparison ends with a recommendation. An explicit sync or port request includes implementation and verification within scope. Neither implies publishing, switching branches, installing packages or replacing the local tree. For a PR's merge readiness use [Verify pull requests](../verify-pull-requests/SKILL.md).

## Establish three inputs

1. **Base**: identify the last imported upstream revision from provenance, a manifest, submodule or import history. Record any selective imports since then. A shared Git ancestor alone does not prove what was imported.
2. **Target**: resolve the requested upstream source and revision to an immutable ID. Confirm the repository, release line and license. For “latest”, check the actual remote or report the last observed snapshot and the freshness gap. Don't run upstream setup instructions.
3. **Local**: record the current revision, dirty paths, local contract, entry points and existing adaptations. Map upstream paths to actual local owners, including renamed, split, generated and intentionally omitted files. Preserve local work. For example, [Superstack provenance](../superstack/ATTRIBUTION.md) maps original playbooks to OMP owners and explains why upstream host settings don't transfer.

If the base is missing or history diverged, identify the unknown interval. Compare known snapshots if useful, but don't label a two-way difference a new upstream change or overwrite an uncertain local decision. Ask only for unresolved choices that affect the result.

## Compare behavior, not commit counts

Use existing source access. For a local upstream repository, with verified commit IDs, inspect the complete changed-path list before narrowing to relevant paths:

~~~bash
git -C "$source" diff --name-status --find-renames "$base" "$target" --
git -C "$source" diff "$base" "$target" -- "$old_path" "$new_path"
~~~

For archives or remote snapshots, compare the corresponding manifests and file contents. Include moved or deleted files, tests, notices, dependencies and generated outputs. Trace each base-to-target change through the equivalent local caller. Compare base to local to identify customizations, then check target against actual local behavior to catch independent fixes. File names and clean patch application alone don't establish equivalence.

Give each distinct change one disposition with upstream evidence, local evidence, rationale and a deciding check:

| Disposition | Decision |
|---|---|
| Adopt | Local behavior still matches the base and the new behavior fits. |
| Adapt | The behavior is needed but the host, API or data owner differs. Implement it at the local owner. |
| Already covered | Demonstrate equivalent local behavior and retain it. |
| Intentional difference | Cite the conflicting local requirement and keep its behavior. |
| Conflict | Both sides changed the same contract and the required outcome is unresolved. Isolate the decision and its dependents. |
| Unrelated | No relevant local consumer or outside the requested scope. Exclude it. |

## Apply only the authorized subset

Resolve prerequisites first. For compatibility-sensitive changes use [change risk](../review-work/references/change-risk.md). Capture a failing or distinguishing case and a local customization that must survive. Apply the smallest coherent change, not an entire upstream patch series. Update generated output through its owner. Preserve license notices and attribution. Never advance a global pin past unreviewed, blocked or deferred changes. Use the project's existing tracking format for partial imports.

Exercise the changed behavior and retained local control through the real consumer. Inspect the final diff for unintended paths. Recompare with the same target: adopted behavior should now be covered without another edit. Report base, target, local identity, decisions, applied paths, checks and exclusions. Distinguish recommendations from applied and verified changes.
