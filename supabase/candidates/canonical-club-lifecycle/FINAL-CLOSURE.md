# STEP-18 final closure — frozen scope

Baseline: CI #2704 (3ad73dd) succeeded 65/65. CI #2705 failed its isolated PostgreSQL anonymous ACL assertion because name-based has_table_privilege attempts private schema lookup under anon. Correction resolves the relation via catalog OID and also tests real direct read rejection. Do not weaken schema privileges.

## Definition of done for default-off delivery
- Corrected CI all jobs green; no skipped security job; review actual run and candidate diff.
- Confirm branch has not diverged from main; enumerate candidate SQL and dependencies; compare actual live function fingerprints and ACLs against guarded SQL before installation. No live SQL based solely on isolated CI.
- Existing recovery, status transition, audit, history, club visibility, storage authorization and gallery consent covered by existing CI. No new product scope in STEP-18.
- Verify cumulative SQL apply/rollback compatibility before requesting installation, not just separately staged module tests. No grant or status expansion as part of default-off installation.
- All transition, suspended history, gallery and anonymous public profile release switches remain false. Server RPC execute grants remain revoked; status constraint does not admit SUSPENDED. Do not activate any paid provider or payments.
- Owner must explicitly approve production installation, merge and deploy. Capture pre-change baseline; preserve history and use guarded rollback. Once real gallery or transition history exists, never drop it; disable access and design non-destructive recovery.

## Activation blockers (not extra requirements for a default-off merge if isolation is verified)
| Gate | Required evidence |
| --- | --- |
| Suspend | Real Storage API upload/delete contention, previously issued signed URL expiry/revocation semantics, service-role worker in-flight side effects, payment-proof and AI obligations; confirm all fail closed before granting transition or admitting SUSPENDED |
| Gallery | Owner browser upload/withdraw/delete acceptance; server-side actual JPEG validation and metadata/privacy handling (envelope check alone insufficient); review quota/egress and rollback |
| Public club | Anon projection and browser tests; real public endpoint and revocation/caching behavior; consent/privacy acceptance |
| Visual | Premium Sports-Tech v1 full-page acceptance belongs to separate visual workstream; no new mock/dummy runtime |

Default-off merge is not equivalent to activation, production acceptance, or completion of these blockers. If cumulative candidate causes regressions even while off, stop release. Keep blockers explicit in handoff to STEP-19; do not silently drop them. No new branch or micro-PR. No database parallel, no external service paid execution. 
