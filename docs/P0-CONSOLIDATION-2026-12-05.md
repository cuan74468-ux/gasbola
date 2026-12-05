# P0 consolidation checkpoint — 2026-12-05 WIB
Baseline `cbb9ebdea89b938e6de1e56f388a7cc2ff7eb462`. PR92 and main CI passed 50 steps each; Pages deployment 47537546872 succeeded. This package is repository-only; no production SQL, role, payment, auth configuration or operational write activation.

## Evidence and corrections
- Supabase migration history: 57 entries, repo previously 56. Restored the exact recorded SQL of 20261205142335 club_jersey_private_storage_slots in the canonical migrations directory, compared byte-equivalent after whitespace and script comment normalization with reviewed source. Do not apply again to this project.
- Explicit unknown or repeated UAT modes now fail closed rather than silently selecting the legacy backend. Bare app.html remains legacy until authorized cutover.
- Write candidate Google OAuth returns through the established callback even if direct read-only dashboard callback is configured. No new redirect URL or provider settings. Candidate flag remains disabled.
- Regression tests guard migration archival, mode selection, candidate callback and inactive write flags.

## Remaining P0 acceptance gates
- 73 legacy commands map to existing RPCs; 14 require uninstalled extension; separate 16 transport routes are not equivalent to those domain commands. Audit signature, grants, role scope, atomicity and idempotency; no blanket feature toggle.
- Inspect server-side permissions independently of UI read-only state; existing authenticated RPC grants do not themselves prove write authorization safe.
- Prove backup and restore, source freeze, identity reconciliation and real owner/member/treasurer/match-admin UAT, including two devices, before controlled cutover.
- Replace monolithic snapshot incrementally with server-scoped paging, preserve original UX and history.
- Admin, creative library/CMS, notification and payment/AI service execution remain separate gates. No live activation.
- GitHub main remains unprotected; require CI on exact candidate before merge. Configure branch protection separately with owner authorization.

## Installed RPC signature checkpoint
Read-only PostgreSQL catalog inspection confirms all 31 candidate allowlisted RPCs exist, each with one named-argument signature and authenticated EXECUTE, no anon EXECUTE. A sanitized fixture captures actual argument names, required counts and types. Existing compiler tests now validate named arguments and required fields against the catalog; no call is made to live data. This is static contract coverage, not proof of semantic/role/atomicity parity; refresh fixture from actual catalog after schema changes. The 14 staged extension commands are excluded because their RPC is not installed.

## Transaction recovery hardening
Original candidate now records a request-ID-only marker in account-scoped sessionStorage before RPC dispatch. It fails closed if storage is unavailable, retains marker on ambiguous network/SQLSTATE 40003 outcomes, and clears it only on a confirmed response or known rollback. Same-tab reload cannot silently reset an ambiguous write. This is not cross-device or server-side durable recovery; explicit operator reconciliation and a server receipt lookup are still required, and there is no automatic replay or browser self-clear. No live writes enabled. Tests use synthetic RPC and storage fixtures.

## Receipt recovery candidate — 2026-12-05
Catalog inspection traced all 31 installed write RPCs through private functions: 28 reach attendance_requests (sporting operations), 2 identity_requests, 1 finance_requests. This is a source-reference trace, not proof that every branch has an atomic successful receipt. Three tables already exist; do not create duplicate ledgers. Candidate SQL exposes only actor-scoped request UUID and COMMITTED/AMBIGUOUS/UNKNOWN. Uses existing live-session verifier; never returns raw payload, result, club ID, invite code, amount or another actor's history. UNKNOWN is never permission to retry, as an in-flight transaction may still commit. Duplicate receipts across families or clubs remain ambiguous. Candidate is not installed or wired to live frontend; no automatic retry or unlock. Run synthetic SQL authorization and status tests in isolated database, check session expiry/revocation, execute grants, result shape and query plan. Verify receipt completion semantics for all actions before enabling operator reconciliation. Same-tab marker from preceding commit remains in force. Cross-device identification requires the exact request UUID; durable cross-device pending intents and reconciliation are separate gates.

## Explicit recovery adapter and workspace UI
Candidate adapter now queries only its own persisted UUID, under fresh authenticated scope. Only an exact COMMITTED response unlocks same-tab saving; UNKNOWN, AMBIGUOUS, malformed response, account change and unavailable storage stay blocked. Positive recovery invalidates stale workspace and reloads, never replays. A compact Indonesian recovery panel shows the status check only when `originalRequestStatus` and the write candidate are enabled. Both remain off in committed config. SQL is not installed; tests use synthetic RPC responses. Cross-device recovery, a durable pending-intent registry, and real UAT remain unimplemented.

## Isolated SQL CI gate
Added a separate PostgreSQL 16 service job with synthetic auth/session and receipt tables matching the observed key contracts. It executes the real candidate SQL and rollback-only authorization/status fixtures; no connection to the active Supabase project or user data. This is not full migrated Supabase integration, performance or production UAT evidence. Check job conclusion before claiming SQL pass.
