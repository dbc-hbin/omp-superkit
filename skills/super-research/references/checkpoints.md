# Research checkpoints

The lead keeps `brief.md`, `goals.json`, append-only `ledger.jsonl` and `outcome.json` in the same `$SESSION_DIR`. Use the actual host session ID as `run_id`. A unique run ID recorded by the lead allows manual continuation when the host exposes no ID.

## Set the goals

Before collection, write the question, constraints, promised answer and observable stopping condition in the brief. In `goals.json` set `schema_version: 1`, `run_id`, `objective`, `when_to_stop`, `status: "active"` and a `goals` array. Give each research axis and final delivery a unique `id`, `objective`, `status`, `depends_on` and `criteria`. The delivery goal depends on the axes that support its claims.

Each criterion needs an `id` unique within its goal, a `scenario`, a binary `pass_condition`, an `expected_evidence` file path and an initial `status: "pending"`. For example, a contested claim may require two independent observation groups and a recorded counter-search in the claim graph. Define the criterion before collecting its evidence.

## Check an axis

Work on an `in_progress` goal or a `pending` goal whose dependencies are complete. Append the goal and criterion IDs, observations and evidence paths, result and rationale to `ledger.jsonl`. Record scope or criterion changes with the reason and preserve earlier results. If a source or capability prevents progress, record the specific gap and mark the affected goal `blocked`. Set the aggregate `paused`, `blocked`, `failed` or `cancelled` when appropriate.

For a passing criterion, set `status: "pass"`, describe the observed result in `evidence` and list the nonempty proof files in `artifacts`. Record relevant counter-evidence checks under `adversarial_classes`. Each entry has a `name`, `status: "pass"` and `evidence` identifying the observed check, or `status: "not_applicable"` and a concrete `reason`.

Bind the result to the inputs used for that observation. Run these [verifier](../scripts/verify-state.mjs) commands from the workspace root. For retained sources, write the complete set of relevant source and proof paths as a JSON array in `inputs.json` and run:

```bash
node "$SKILL_DIR/scripts/verify-state.mjs" snapshot-files "$SESSION_DIR/inputs.json"
```

For a repository-wide code observation, use `snapshot [cwd]` to bind the Git tree, tracked changes and untracked inputs. The Git capture excludes `doc/super-research/` so updating the journal preserves the checkpoint. Use explicit file capture for observations whose inputs live inside that directory. Copy the returned `tree`, `worktree_diff`, `capture_cwd` and, for file capture, `capture_inputs` onto the criterion. Relative artifact paths resolve from the workspace root. A changed input requires fresh evidence for the affected observation.

```bash
node "$SKILL_DIR/scripts/verify-state.mjs" "$SESSION_DIR/goals.json" --goal "$GOAL_ID"
```

On success, append the checkpoint to the ledger and mark the goal `complete`. Only criteria explicitly marked `essential: false` can be deferred at an axis checkpoint. After interruption, reconcile the brief, goals and ledger with the retained observations and continue the next eligible axis.

## Finish the run

Resolve each promised format using the [delivery checks](deliverable-phase.md#6-outcome-schema-and-closing-briefing). Record the actual result, including any blocked format and its reason. Run `outcome finish`, close the delivery goal on its evidence and validate the aggregate:

```bash
node "$SKILL_DIR/scripts/verify-state.mjs" "$SESSION_DIR/goals.json" --final
```

The final check requires a matching run ID, a nonempty brief and ledger, and an `active` or already `complete` aggregate. It verifies complete goals, valid dependencies, fresh evidence for every criterion, and consistency of the finished sibling `outcome.json` with the current files and edition receipts. Changing a delivery row, gate, render or repair result reopens the outcome. Run the applicable report gates, inspect the actual outputs and resolve any blocking repair for the affected edition before finishing again. Append the final result and mark the aggregate complete when the evidence establishes the requested outcome. Disclose any blocked format and include the outcome briefing with the cited answer.
