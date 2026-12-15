# Migrate callers, then delete the legacy API

Cut over an internal API only if the project can absorb the break and no supported consumer needs the old contract. For public callers, older readers or persisted data, check [change risk](skill://review-work/references/change-risk.md) before dropping compatibility.

1. Inventory callers, exports, tests, docs and examples. Search for dynamic and string uses a rename may miss. Check for supported consumers outside the cutover.
2. Migrate all callers in scope, then remove the old API, aliases and obsolete adapters in the same change. Keep compatibility where still needed or removal is unproven.
3. Test the new contract and preserve proof of supported behavior. Apply [test retention criteria](skill://programming/references/testing/junk-classes.md) before deleting obsolete assertions. Search for old references and exercise a real caller. Report the compatibility decision, caller evidence and gaps.

[Source and license](../../ATTRIBUTION.md).
