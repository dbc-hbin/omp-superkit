# Triage existing findings

The lead assesses only reported claims. For triage alone, stay read-only: no panel, full QA or gate verdict. Merge by cause. Ignore votes and severity labels. Reuse prior decisions unless evidence or requirements change.

Try to disprove each claim against current callers, guards and contracts. Reuse proof; verify disputed runtime claims with the smallest permitted reproduction. State who actually encounters the trigger, what they lose and how they recover. Don't guess frequencies.

Compare doing nothing with the simplest adequate change. Prefer removing the cause or reusing existing behavior. Justify new state, locks, retries or fallbacks against lasting maintenance and regression risk. If fixes breed narrower exceptions, reconsider the mechanism.

Classify the proposed action, not just the defect. Give one label and reason per cause. Zero repairs is valid.

- **SIMPLIFY**: repair needed, proposed mechanism rejected. Name the simpler alternative (e.g. remove the cause instead of adding state).
- **FIX**: repair needed, no simpler alternative to the proposed fix or none proposed. Name the minimum correction.
- **DISMISS** refuted claims, preferences or unrelated work. Name the evidence or scope boundary.
- **UNVERIFIED** if evidence is missing. Name the smallest decisive check.
- **ACCEPT RISK**: the lead decides without asking the user. Leave code unchanged only when harm is demonstrably rare, minor, recoverable and outweighed by fix costs. Never waive requirements, supported contracts, security, money, data loss, corruption or irreversible effects.

Recommendations neither authorize edits nor override QA or independent approval. Surface disagreements separately from the original verdict.
