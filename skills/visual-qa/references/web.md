# Web capture

### Machine pre-check - the detect SDK before any reviewer

Before capturing a web surface for reviewers, account for detect coverage on every enumerated page. Reuse detect JSON from an existing frontend handoff for each required detector row only when it proves the current build or verified unchanged rendered inputs, the same page and render state, and the required detector configuration and coverage (including viewports and reflow/stress). Run only missing or changed rows, including rows whose match or completion cannot be established. In standalone QA with no matching output, run all required detector rows.

Read the bundled [detector reference](../../frontend/references/perfection/detect.md) and follow its default web scan and SDK routes for the rows you need.

An error or warning is a FAIL on the matching checklist item (E2 contrast, B8 type scale, A9 or A13 layout, F8/F9 surfaces and scaffolds, C4 wrapping) before either reviewer looks; fix it and rerun the affected rows. Keep the JSON and coverage record beside the captures and give them to both reviewers. Reusing detect output does not change the applicable capture matrix, replace real captures, or replace either independent review. Native and TUI surfaces skip this step.

Check the [browser setup prerequisites](browser-setup.md#native-eval-browser-prerequisite) before using native Eval, then capture the ACTUAL web surface and record the backend. Authenticated rows require an authorized real-session relay/CDP route. Record each exact required capture or emulation gap as `blocked_capability`; use authoritative native/CLI capture where it is authorized and can prove the required row. Full 390/1440/1920 light/dark matrix is required only for explicit visual-fidelity/reference work or when those surfaces are actually part of the acceptance criteria.
