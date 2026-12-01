# GASBOLA — Audit integrasi & hardening, 1 Desember 2026
Baseline e5af5d2. 31 tabs (13 legacy, 18 V3), V2 real test PASS 9. Public V005 remains demo.
## Fixed in candidate
- Match role adapter no longer rewrites owner identity; canonical domain permits explicit match-admin list for match operations only, derived from approved members by runtime.
- Unified command layer clones input aggregate before mutation; failures do not mutate prior state. Club creation and role elevation require distinct superadmin review; role revocation effective on next command. Server trusted identity required; no actor from client payload.
- Invoice intent resolves own active due and merchant from trusted config, ignores client amount; manual payment conflicts blocked. Private TEST settlement links due/cash/receipt/outbox exactly once, rejects mismatches. No live provider calls.
- Club timer isolation, private read projection, league scope, attendance-filtered spin, role review. Demo V006 fixes owner impersonation, timer leak, direct role promotion replaced with explicitly simulated approval, and league history; no authentication claims.
## Private GAS integration runner
Add gas/staging-v3/Integration.gs as a NEW file in existing bound script. Keep V2 Code.gs. Run gb3RunIntegrationTest as verified STAGING owner; uses V2 owner and DB properties. Real GAS/Sheet execution stores one isolated JSON snapshot plus test outcome in v3_test_runs and checks read-back. No HTTP endpoint, no actual external payments or messaging; no normalized-table mutations. Node scenario checks role review, cross-club denial, invoice/cash, spin, league and sparring. The test snapshot is a staging artifact, NOT production persistence.
## Open P0/P1
- Implement actual Google identity verification + session issuance/revocation, verified WhatsApp linkage and real superadmin workspace; proof/consent policies.
- Reconcile schema to one normalized source of truth, including user accounts, approval requests, matchday link, timers, provider merchants/invoices/receipts, outbox, audit and durable idempotency. Current V3 sheets remain candidate, not populated by runner. Use transactional batch with lock/version and recovery; avoid overwriting legacy. Need unique server-generated IDs, limits, schema preflight, conflict recovery, quota tests. Current in-memory runtime does not itself supply transactional durable writes.
- Wire actual API/client with server-derived actor and tenant; no public mutation endpoint until real authentication tested. Actual onboarding → approved club → workspace not yet integrated.
- Provider checkout, verified callbacks/polling, settlement/refund/fees and WA consent/templates/cost limits are OFF. Verify provider docs and account before implementation.
- Complete real match time gates, timer pause, roster changes, invite acceptance, assets/QRIS, notification worker, and multi-device UAT. Demo remains local; not GO LIVE production.
