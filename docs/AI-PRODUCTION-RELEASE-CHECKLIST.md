# GASBOLA AI production release gates — 2026-12-07

## Current verified checkpoint

PR #139 at e21336438e215c7eacd8f0372f666d331123e227: CI run 47753866757 completed successfully (isolated PostgreSQL receipt recovery and application test jobs). This does not certify later commits or production. Read-only Supabase probe: integration control and admin table present; AI policy, ledger, control RPC, history RPC absent; Edge Function inventory empty. No production mutation or paid call performed.

## Scope and installation order (no paid execution)

1. Review the exact final PR SHA, full CI including browser checks, and database security review. Require explicit owner approval for production installation. Record main/deployed SHA and a verified database backup/restore point.
2. Publish compatible frontend code with AI feature flag absent/false; do not enable the AI UI yet. Existing older cached clients expect 13 providers, so verify upgrade/cache handling before adding the AIport row. No duplicate database or branch.
3. Run preflight.sql on the intended Supabase project. Expect prerequisites present and all AI candidate objects absent for first install. If partially installed, stop and reconcile; never blindly reapply.
4. Apply canonical-ai-production-engine/apply.sql only after approval, transactionally. Verify policy disabled, 32 catalog rows, 14 text pilot routes and no jobs; verify grants, RLS, and rollback preconditions. No AI generation, no media, no customer credits.
5. Deploy ai-gateway Edge Function with verified JWT configuration; verify imports and target project/origin. Supabase secrets GASBOLA_AI_PRIMARY_PROVIDER=AIPORT, GASBOLA_AI_EXECUTION_ENABLED=false, GASBOLA_AI_MEDIA_ENABLED=false. Owner enters key privately via Edge Function secrets, never through GitHub/browser form/chat.
6. Verify authenticated admin-only read operations and non-admin/demo rejection. Run providerCheck (GET model catalog, not generation), then enable the candidate UI flag only after installation/read-only UAT approval. Check original club/regular/demo workflows remain functional.
7. Owner verifies AIport balance, actual model access, current pricing and vendor-side spending limit in account dashboard. Configure draft policy and exactly one low-cost text route. Explicitly approve a bounded paid test and its amount before enabling either execution gate. No automatic retries. Reconcile provider dashboard record, reported tokens and actual deducted IDR with the GASBOLA job. Immediately disable after pilot.
8. Expand only after owner acceptance and a separately reviewed release. User-facing credits/payment, canonical factual skills, media durable jobs/storage/consent and public activation remain separate blockers; do not present these as live.

## Stop / rollback

Disable GASBOLA_AI_EXECUTION_ENABLED and GASBOLA_AI_MEDIA_ENABLED, disable database policy via admin control, and remove UI flag. Preserve all job and policy history. Use candidate rollback.sql only if its guards confirm no history; otherwise repair forward. Do not remove legacy integration control or existing club data. Inspect logs without exposing keys or private briefs.

## Evidence checklist

Record exact commit, workflow run, SQL pre/post checks, Edge Function deployment version, secret presence (never value), account model check, actual charged amount, no-duplicate job proof, admin/regular/demo UAT, and rollback result. A PASS for source tests is not a live production PASS.

## Current implementation bounds

14 user-brief text skills are candidates, 11 fact-dependent text skills and 7 media skills remain blocked. AIport response usage evidence is sanitized and stored with a successfully validated draft; no price or actual invoice is inferred. A failed or invalid response can still be charged; its reservation remains held as UNKNOWN. Full financial reconciliation and customer balance system are not implemented.

Media storage prerequisite (separate approval): create private gasbola-ai-private via Storage UI/API, file limit 8 MiB, MIME allowlist image/png,image/jpeg,image/webp,video/mp4. Existing gasbola-media remains unchanged. Install restrictive worker-only Storage policy before bucket provisioning. Validate no anonymous/authenticated access and exact worker readback. Never delete bucket/objects through SQL. If rollback after provision, retain deny policy until bucket is verified empty/removed via Storage API; otherwise disable and repair forward. Secure output egress for variable provider hosts remains unresolved; never accept arbitrary HTTPS URLs or resubmit paid jobs to recover files.

## Updated release inventory (checkpoint 5dfca7e; subsequent cancellation commit requires CI)

- Verified prior CI 47762274621 success (confirmed credit quote); 47762680716 SQL success, app job not yet complete at inspection.
- 14 user-brief text and 5 no-reference media routes have candidate HTTP/UI paths. Eleven fact-dependent text routes and two reference-dependent image routes remain blocked. No claim of 32 executable routes. All execution defaults off. No live AIport generation or customer payment.
- Candidate noncash promotion credits: draft price/grant for own Super Admin only; atomic confirmed hold, success capture, terminal media failure release. Explicit cancellation before dispatch now fences worker admission and releases only that hold; UNKNOWN/RUNNING/SUBMITTING never auto-refunded or resubmitted. Cancelled estimates remain in daily admission accounting. Credit ledger is not a financial wallet. Billing evidence is operator-attested, not verified invoice; no payment/margin claims.
- Blockers before public release: reference consent and secure verified upload, authoritative facts adapters (not fabricated briefs), creative library retention and publication, provider actual price/receipt and variable media result host, orphan object reconciliation, unknown charge/hold resolution, customer payment verification and applicable terms, non-admin/demo authorization, real end-to-end UAT. Keep blocked routes blocked. Verify existing regular/demo UI parity. Do not scope-creep into payment collection before a product decision. 
- Pilot first installation must be explicitly approved; record exact final SHA and CI, backup/restore, read-only preflight, install default-off, deploy function, enter key privately, verify model catalog; paid test requires separate bounded approval. No production DDL or balance grant implied by this checklist.

## 2026-12-07 — Installed default-off in existing test project

Owner authorized consolidation and waived full database backup as the environment remains a trial. Existing records retained; pre/post count: 4 clubs, 3 profiles, 1 pre-existing recovery journal row. Exact source 9775abec78574e0cb39baa6f85293a609ae90c01, main CI 47772567770 PASS. Social baseline guard passed read-only; migration 20261207074316 applied successfully; private social tables empty, anonymous RPC and direct authenticated profile-social table SELECT denied. AI migration 20261207074340 applied successfully; 32 skills, 14 text pilot candidates, zero text/media jobs, zero credit accounts. Database execution/media/credit switches false. Authenticated worker claim and anonymous quote denied. Existing integration catalog grew from 13 to 14; current client accepts either catalog while older cached admin clients may require refresh.

Edge Function ai-gateway v1 ACTIVE, verify_jwt=true, deployed from exact source 9775abec78574e0cb39baa6f85293a609ae90c01; bundle hash 91876843001a322fefff9eb6059bc22a228825d20346c1676e5c37257f2d3ba4. No key installed or inspected in this operation; execution requires affirmative env and database switches. Actual secret settings and authenticated live UAT not verified. Frontend social and AI flags remain absent/off. Media bucket not provisioned. No provider requests or charges, no payment activation. Use guarded candidate rollback only while no history exists; never roll back existing club data. Record applied SQL byte-identically under migration history and test isolated chronological application/rollback before enabling features. This checkpoint supersedes the earlier absent-schema status above.

## 2026-12-07 — Enable existing canonical social and Super Admin AI UI controls, not execution

Source main a19f2f0f0214578f6f44809245c5da462cdf8ef8; full push CI 47774377506 PASS. Live database read-only role simulation (transaction rolled back): active regular Super Admin received correct AI control, media control, credit and billing contracts and own social contract; active non-admin denied AI control and received own social contract. All AI private tables RLS enabled; DB execution/media/credit disabled; zero jobs; media bucket absent. This is not browser authentication or live user UAT. Enabled originalSocialCandidate and originalAIGatewayControlCandidate in existing canonical workspace config only, identical cache version across all three entrypoints. No permanent Supabase cutover change, no payment, no paid production enable, no new API key or secret values. If client integration regresses, revert config and three cache changes; preserve database and journal. Verify real browser access, role-specific UI and no-charge provider setup before paid pilot.


## 2026-12-08 — AIport preset installed default-off
Owner authorized PR #161 merge and infrastructure installation. Merge 427b5da26e371918e451a5a98a0c122cff65f36b; source CI 48059778876 PASS including AI_DEFAULT_SETUP_ATOMIC_PASS. Production migration 20261208123936 installed exact candidate apply SQL. RPC present, anon execute denied, two AIport-only constraints validated. Revision 0, no configured routes/prices, no text/media jobs, all execution and credit policies disabled. Do not execute preset until model catalog and pricing are checked; no automatic paid activation. Existing restrictive worker-only policy for gasbola-ai-private verified; bucket absent and connector has no supported Storage create-bucket action. Provision through Storage dashboard, private, 8 MiB, image/png,image/jpeg,image/webp,video/mp4. Do not write storage metadata with SQL. Secrets not inspected or changed; live gateway parity and real UAT not yet verified. Rollback removes preset RPC and constraints, preserves policies/history; no rollback executed. Reconcile installed migration and CI, no production replay.
