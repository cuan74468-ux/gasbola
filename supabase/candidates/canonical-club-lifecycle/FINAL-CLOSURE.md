# STEP-18 final closure — frozen scope

Baseline: CI #2704 (3ad73dd) succeeded 65/65. CI #2705 failed its isolated PostgreSQL anonymous ACL assertion because name-based has_table_privilege attempts private schema lookup under anon. Correction resolves the relation via catalog OID and also tests real direct read rejection. Do not weaken schema privileges.

## Definition of done for default-off delivery
- Corrected CI all jobs green; no skipped security job; review actual run and candidate diff.
- Confirm branch has not diverged from main; enumerate candidate SQL and dependencies; compare actual live function fingerprints and ACLs against guarded SQL before installation. No live SQL based solely on isolated CI.
- Existing recovery, status transition, audit, history, club visibility, storage authorization and gallery consent covered by existing CI. No new product scope in STEP-18.
- Verify cumulative SQL apply/rollback compatibility before requesting installation, not just separately staged module tests. No grant or status expansion as part of default-off installation.
- All transition, suspended history, gallery and anonymous public profile release switches remain false. Server RPC execute grants remain revoked; status constraint does not admit SUSPENDED. Do not activate any paid provider or payments.
- Owner must explicitly approve production installation, merge and deploy. Capture pre-change baseline; preserve history and use guarded rollback. Once real gallery or transition history exists, never drop it; disable access and design non-destructive recovery.

## Mandatory outstanding work (owner direction: finish everything already started or touched)
A default-off delivery, if approved, is an intermediate milestone only. Do not label STEP-18 fully complete, drop an outstanding task, or treat the feature as operational until the evidence below is collected. No new feature scope. Full visual work remains a distinct existing workstream, not cancelled or optional.
| Gate | Required evidence |
| --- | --- |
| Suspend | Real Storage API upload/delete contention, previously issued signed URL expiry/revocation semantics, service-role worker in-flight side effects, payment-proof and AI obligations; confirm all fail closed before granting transition or admitting SUSPENDED |
| Gallery | Owner browser upload/withdraw/delete acceptance; server-side actual JPEG validation and metadata/privacy handling (envelope check alone insufficient); review quota/egress and rollback |
| Public club | Anon projection and browser tests; real public endpoint and revocation/caching behavior; consent/privacy acceptance |
| Visual | Premium Sports-Tech v1 full-page acceptance belongs to separate visual workstream; no new mock/dummy runtime |

Default-off merge is not equivalent to activation, production acceptance, or completion of these blockers. If cumulative candidate causes regressions even while off, stop release. Every item remains an explicit obligation with acceptance evidence and owner approval for any actual production activation. A default-off merge does not close an unresolved obligation. No new branch or micro-PR. No database parallel, no external service paid execution. 

## Read-only production baseline audit — 2026-12-11
- 46/46 existing core/asset table scopes present with uuid club_id; four buckets private.
- Ten explicit pre-install function MD5 guards match actual production; creative_actor MD5 recorded as 0cb33c9af2f86d4ba1a4b6434c8caea1, exact-body comparison remains in candidate SQL.
- SUSPENDED not accepted by clubs_status_check; lifecycle transition, gallery, public profile, core fence and suspended history candidate functions absent. No production writes.
- CI #2706 PostgreSQL 11/11 success; application job still running at audit. New cumulative CI runs existing asset dependencies and candidate guards together in the existing build-first transaction, checks default-off ACL/47 scoped row fences, exercises existing lifecycle test, checks additional candidate rollbacks and rolls back the outer transaction. Not real Storage API testing or full production installation rehearsal. Results pending.

## Gallery transport and browser regression
CI #2707 succeeded (66/66). Review found an actual double-unwrapping bug in clubGallery transport; corrected to use guarded() once, with exact response shape and role/consent scope validation. Existing canonical cover browser cases now also exercise owner upload (real PNG-to-JPEG browser conversion), publication, withdrawal, deletion, member read-only and demo exclusion. The browser UI refuses publication of an undecodable image; server-side full JPEG decoding and metadata validation remain mandatory. Tests use existing isolated fixtures, not production data. Pending CI.

## Server-side gallery image validation candidate
CI #2708 succeeded (66/66). Added a default-off, single-purpose Supabase Edge Function with a pinned decoder/encoder and integrity lock, no AI provider. Re-encodes validated pixels, removes original metadata, bounds 100 KB and 640px, denies direct authenticated ADD. Worker RPC remains revoked; uses Auth-verified session and rechecks canonical owner, demo, lifecycle and quota in PostgreSQL. This is a candidate with real codec unit tests and DB authorization regression, not yet a deployed Edge Function. Production runtime verification and the remaining external storage/AI/payment obligations stay open. No feature activation or production writes.

## Storage operation boundary candidate — 2026-12-11
CI #2710 success 67/67. Read-only live audit: 14 object metadata rows in gasbola-media, zero in the other three private buckets; actual storage.operation(), allow_only_operation(text), allow_any_operation(text[]) are installed. Reviewed official helper docs and upstream route identifiers (https://supabase.com/docs/guides/storage/schema/helper-functions and https://github.com/supabase/storage/blob/master/src/http/routes/operations.ts). New restrictive operation allowlist for all four buckets limits direct clients to authenticated list/read and expected direct upload/update/delete, excluding signing, signed upload, move/copy, unknown and alternate operations. Separate from default-off installation: actual HTTP compatibility evidence and owner approval required. SQL tests reuse existing cover fixture and helper semantics, exercise operation denial, allowed operations and policy rollback. AI server signing has an independent default-off environment gate GASBOLA_AI_MEDIA_DOWNLOAD_ENABLED. Previously issued links are NOT revoked. No actual production signing or file mutation performed. Before suspend activation verify real HTTP operations for each actor/bucket, resolve prior signed links, test in-flight physical transfers, confirm service-role/provider obligations. No signing key rotation, legacy file deletion or provider activation. CI pending.
