# GASBOLA STAGING v2 — 1 Desember 2026

## Install (one bound script, browser only)
1. Open the private GASBOLA STAGING Sheet > Extensions > Apps Script. Paste the entire gas/staging-v2/Code.gs into Code.gs, replacing the default stub only. Save. Do not paste the legacy gas/Code.gs alongside it.
2. Select setupStaging, click Run and authorize with the owner Google account. It checks the exact STAGING spreadsheet title, eight headers, and CLUB-DEMO marker; binds ID and owner privately in Script Properties. No IDs or credentials are committed.
3. Select runStagingSelfTest, click Run. Inspect Execution log and test_runs. Each run writes an isolated TEST match and nine real test results into Sheets. No live payment, no real phone number. Do not edit sheets manually during tests.
4. Reload Sheet to use GASBOLA STAGING menu, or select openStagingConsole to use the sidebar. If needed, deploy web app as the owner with access Only myself; never Anyone. No public frontend connection yet.

## Scope
Eight active v2 tables: seven blueprint entities plus test_runs. Five legacy tables preserved unused. Fixture: one fictional club, five members, one fictional venue and one template match. No real data. Each test uses a fresh match, stores results, and leaves historical records for audit.
Private owner-only runtime exercises join, capacity, FIFO promotion, duplicate rejection, fee locking, normal/free/half GK fee math, payment idempotency, 2/3 team assignment and finish. The script validates owner identity and schema and uses ScriptLock. The test-only functions simulate administrative actions; they are NOT public member auth or a production API. No real QRIS, cash ledger, OAuth/WA OTP integration, guest approval, cutoff, votes, results, timer, verified venues, public data integration. Partial writes across Sheets are possible if a service call fails; test match is isolated and failures recorded where possible. Production remains NO-GO until transactional recovery, access controls and end-to-end runtime tests.
