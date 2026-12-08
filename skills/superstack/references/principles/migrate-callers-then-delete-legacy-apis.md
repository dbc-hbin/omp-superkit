# Migrate callers, then delete the legacy API

Use a coordinated cutover for an internal API when no supported consumer requires the old contract and the project can absorb the break. For public callers, older readers or persisted data, check [change risk](skill://review-work/references/change-risk.md) before deciding which compatibility paths can be removed.

1. Inventory callers, exports, tests, docs and examples. Search for string-based and dynamic uses a symbol rename might miss. Establish whether any supported consumer outside the cutover uses the old contract.
2. Migrate every caller in the cutover, then remove the retired API, aliases and obsolete adapters in the same change. Retain compatibility wherever a supported dependency still needs it or removal remains unproven.
3. Update tests to exercise the new contract while preserving proof of supported behavior. Apply the [test retention criteria](skill://programming/references/testing/junk-classes.md) before deleting obsolete assertions. Search for old references and exercise the new API through a real caller. Report the compatibility choice, caller evidence and outstanding gaps.

[Source and license](../../ATTRIBUTION.md).
