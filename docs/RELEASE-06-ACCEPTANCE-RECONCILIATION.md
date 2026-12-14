# Release 06 — acceptance reconciliation and archive access

Baseline main 10da313 (05B.4). Selective source from PR #214, not a wholesale merge. Tree-to-tree audit at 10da313 vs ac8d679: 41 candidate paths differ (10 absent, 31 differing); these are not all outstanding features. Preserve current main security, staged UI, tests and release decisions.

This package gives existing eligible users a read-only private project archive, with owner-only club scope, per-operation workspace checks, LIST/GET/DOWNLOAD allowlist, independent revision/title check, and an editor-compatible JSON export including hydrated image layers. The prior editor remains a secondary fallback; no data deletion, publication, provider request, credit or hosted mutation. Browser tests use isolated fixtures only. Rollback by revert.

Remaining acceptance: reconcile public club page/gallery and lifecycle UI, commercial adapter and receipt flows, remaining media recovery and catalog tests; verify the live hosted contract before enabling each gate; never infer that source presence means deployment or activation. Complete real role and device UAT, backup/restore, cost and legal/hosting approvals, provider quality and approved payment/credit policy before declaring GO. Existing STEP/FIN/OWN register remains authoritative. Six sensitive AI flags stay false; no mass merge PR #214.
