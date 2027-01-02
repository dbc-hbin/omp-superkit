# omp-superkit

English | [한국어](README.ko.md) | [简体中文](README.zh-CN.md)

Use `/super` to give [Oh My Pi (OMP)](https://github.com/can1357/oh-my-pi) a goal, or `/superstack` to have it choose a procedure for each request. For a specific deliverable, ask directly for a plan, an implementation, a cited research report, or work ordered by dependencies.

## Quick start

With Git, Bun, and OMP installed, clone the extension and generate its frontend reference files.

```sh
git clone --recurse-submodules https://github.com/dbc-hbin/omp-superkit.git
cd omp-superkit
bun upstream/frontend-source-pins.mjs
bun run build
omp -e .
```

To work in another project, start OMP in that project with `omp -e /absolute/path/to/omp-superkit`.

**If `moonshot-task` is missing from `/agents`:** Pass the Superkit directory to `-e`, not `index.ts`. Loading only `index.ts` or symlinking the directory under `~/.omp/agent/extensions/` can expose `/superstack` without making OMP scan the package's `agents/` directory. For a persistent install, run `omp plugin link /absolute/path/to/omp-superkit` and start a new OMP session.

In the interactive terminal, try one of these requests.

```text
/super Fix duplicate notifications and verify that a retry sends only one.
/superstack Find out why a retry sends two notifications. Leave the code as it is.
/super-research Compare the retry guarantees of the two providers and cite their documentation.
```

## Choose a workflow

| Command | What it produces | Who manages the work |
| --- | --- | --- |
| `/super <task>` | A verified result for a single goal | The interactive route uses OMP’s native goal. Existing goals, including paused ones, take precedence. |
| `/superstack [task]` | A procedure chosen for the request, such as diagnosing a failure or reviewing a change | Superstack selects pstack/Poteto playbooks and skills on the current session branch. |
| `/super-plan <request>` | A plan with decisions, phases, and acceptance checks | OMP’s terminal plan mode owns the read-only guard, plan artifact, and approval. Without native mode control, the skill returns a plan as text. |
| `/super-run <plan>` | The selected plan implemented and checked | OMP tracks progress with native todos and orchestration. |
| `/super-research <question>` | A cited answer or report with evidence for and against its claims | Research owns its journal, goals, evidence, and outcome in one run directory. |
| `/super-graph <task>` | A phase executed in dependency order, with verified handoffs | Graph stores node state in `graph.json` and transitions in `ledger.jsonl` under `doc/super-graph/<run-id>/`. |

Start the input with the command. The six commands also accept the bare name, for example `super-plan <request>`. Plain SUPER starts no specialist workflow. RPC clients create and control native goals through OMP’s goal API.

The command bridge supplies OMP’s default keyword when applicable. Plan uses `ultrathink`, Run uses `orchestrate`, and Research and Graph use `workflowz`. An explicit native keyword takes precedence. OMP controls keyword availability, tool permissions, and execution. [OMP workflow contract](skills/super/references/omp-contract.md)

## Research files

A new research run writes to `doc/super-research/<host-session-id>/` in the working project. The same directory holds the brief, goals and progress ledger, source records, claim checks, and `outcome.json`. Initialization records the start time in the `startedAt` field of `outcome.json`. For a manual run without a host session ID, choose a unique run ID and use it as the directory name. [Research workflow](skills/super-research/SKILL.md)

From the project where the research ran, recheck every goal criterion and the finished outcome with the following command. Substitute the extension path and the actual run ID.

```sh
bun /absolute/path/to/omp-superkit/skills/super-research/scripts/verify-state.mjs doc/super-research/RUN_ID/goals.json --final
```

## Superstack and specialists

`/superstack` enables routing for follow-ups on the current branch. After the read-only diagnosis above, you can say “Now fix it and verify a retry” to authorize the change. `/superstack off` turns routing off. For one request, put the keyword inside the task, as in “Review the retry change using superstack.”

Superstack is off by default. To enable it, add the following to your OMP user configuration (`~/.omp/agent/config.yml`, or `config.yaml` if active). A saved branch choice takes precedence. Each child uses its parent's Superstack setting at dispatch, including a one-request activation. This does not start a SUPER goal or change the child's permissions.

```yaml
superstack:
  defaultEnabled: true
```

Enable Superstack to use its 38 pstack-derived workflow skills, such as `/refactor`, `/skill:trace-forensics`, and `/skill:skill-authoring`. Performance diagnosis, iterative optimization, comparisons and PR verification have direct entries: `/skill:perf-issue`, `/skill:hillclimb`, `/skill:compare-approaches` and `/skill:verify-pull-requests`.

When Superstack is off, OMP still lists these skills in slash command suggestions and `skill://` completions. You can read the skill files directly, but to run a skill by command or alias, first use `/superstack` on the current branch.

The 24 decision principles are on-demand references, not commands. TypeScript rules and benchmark checks live in Programming and Debugging references. The catalog maps every original name to its current owner. [pstack catalog](skills/superstack/references/pstack-catalog.md) · [Poteto procedures and attribution](skills/superstack/ATTRIBUTION.md)

Superstack lists decision triggers in the entry policy. Read only matching procedures and reuse complete, current copies across turns. In the requested format, name each principle that shaped a decision and the choice it informed. No skill inventory is required.

Other specialists work independently.

- Use `/debugging` to diagnose a defect, `/skill:programming` to implement a change, or `/review-work` to review the result.
- Use `/frontend` to build or refine a UI and `/visual-qa` to check it on the rendered surface. The frontend guidance starts from the brief, real content, and existing design system. [Design guidance](skills/frontend/references/design/anti-slop.md)
- Before features, behavior/contract changes, and cross-module refactors, Superstack instructs the model to read `spec-driven-development`; it is not for routine fixes, mechanical edits, or read-only work. `/skill:spec-driven-development` works directly without Superstack. It keeps the change small, preserves existing behavior, and checks the result against the request, without requiring a separate plan or generated spec.
- Use `/web-browser` for browser interaction, `/data-scientist` for analysis, or `/skill:moonshot` for a measurable engineering stretch goal. [Skill directory](skills/)

## Runtime controls

| Control | Effect |
| --- | --- |
| `/stop-continuation` and `/resume-continuation` | Stop or explicitly resume eligible SUPER work. In the terminal these controls can pause and resume the native goal started by this session’s plain SUPER invocation. |
| `--super-disabled` | Disable SUPER activation and the automatic interactive route to a native goal. |
| `--super-workflows-disabled` | Disable automatic workflow selection and Superstack routing. |
| `--super-continuation-disabled` | Disable automatic continuation supplied by Superkit. OMP manages its own goal modes. |

Superkit applies model-specific prompts to supported main and child sessions. During a session, model selectors containing `gpt` use `apply_patch`. Other selectors use `replace`. OMP still enforces its active tool set, edit restrictions, and approvals. [Model profiles](prompts/models/)

Use [Agent evals](skills/agent-evals/SKILL.md) for evaluation and [Hillclimb](skills/hillclimb/SKILL.md) for iterative improvement. Superkit leaves `ratchet.enabled` to OMP. Ask for Ratchet explicitly to use its approval workflow.

## Updates and development

For a Git installation, run `/superkit-update` in the main interactive OMP session. You don't need `bun link`. Changes to tracked files block the update. Confirm the path to the Superkit checkout OMP loaded and the latest stable version. The command checks out the release tag in detached HEAD mode and rebuilds the frontend references. Restart OMP when it finishes.

If you installed Superkit from a ZIP, download the [latest release ZIP](https://github.com/dbc-hbin/omp-superkit/releases/latest) instead.

To update manually, update your Git checkout, then run these commands to fetch the pinned frontend sources and rebuild the references. Restart OMP afterward.

The [frontend upstream workflow](.github/workflows/frontend-upstreams.yml) checks the upstream default branches daily and publishes updated pins only after the reference build and its focused tests pass. Local builds use the recorded pins without fetching.

```sh
git submodule update --init --recursive
bun upstream/frontend-source-pins.mjs
bun run build
```

From the checkout, install the development dependencies, run the local checks, then use the host suite to exercise OMP itself.

```sh
bun install
bun run check
bun run test:host
```

`check` runs the test linter, TypeScript, and Bun tests. `test:host` downloads the latest stable OMP release for macOS, Linux or Windows (arm64 or x64) and verifies its SHA-256 before running integration checks. On Windows, the Go rule tests run the checker with Git for Windows' Bash. The interactive TUI can also notify you of a newer Superkit release. Use `--offline` or set `startup.checkUpdate` to `false` to suppress that check.

## License

Superkit's original code and documentation use the [MIT License](LICENSE). Third-party material retains the licenses listed in its accompanying license and attribution files.
