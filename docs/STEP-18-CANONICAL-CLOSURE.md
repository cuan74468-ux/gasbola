# STEP-18 / SYS-02–04 — canonical administration and publication closure

Baseline main 12d4a942d7af14eba82efa3510852c7c9d7eb489; PR #206 merged; GitHub Pages 48500382641 success. Main CI 48500385090 in progress at audit. Existing queue only; not a new roadmap or readiness certificate.

## Evidence and disposition (10 Dec 2026)

- Live read-only aggregate: 2 active platform admins, 4 regular clubs, 0 CMS drafts/publications/audit events. Public RPC names get_platform_control and save_platform_content; installed private platform_content_save explicitly rejects PUBLISH. No live mutations or account identities collected. Real admin acceptance remains open.
- Registry, list/pagination and audit: existing canonical platform console. Approval of clubs/roles uses existing onboarding workflow; do not duplicate. Admin edit/status legacy commands platform.club.edit/status are not equivalent to review; originalPlatformClubManagement is false and no dedicated platform RPC appeared in live catalog. Requires scoped canonical contract (revision, reason, admin authorization, receipt/audit, suspension invariants) and explicit backend approval before activation.
- Platform CMS: existing private draft SAVE/ARCHIVE/RESTORE and public projection; production PUBLISH disabled by server and frontend. No public changes authorized by this patch. Candidate validates canonical rows and requests, prevents changed-intent retry in a mounted editor, reuses request identity for same lifecycle intent, preserves explicit confirmation. Cross-device recovery and real admin acceptance not demonstrated.
- Club CMS/assets: legacy clubCms calls cms.asset.get and legacy mutations; no canonical equivalent in original-entry dispatch. Existing private creative projects and identity media are not automatic publication. Need scoped assets, consent and approved publication contract; do not route to GAS or expose private media.
- Public club showcase: original-view sets publicClubRing false. Existing club consent/publicShowcase and Open Mabar prerequisites are separate from a public gallery. Do not falsely claim gallery parity; preserve explicit consent, approved club and revocation semantics before enabling.
- Remaining literal historical transports: ai.quote, cms.asset.get, document.list/save, library.get/list/saveImage/status, visual.cancel/jobs/plan/prepare, studio.draft; pilot.view/mutate and media.get have canonical dispatch. Dedicated adapters for AI/creative/commercial must be audited in existing STEP-21–24; names alone do not prove reachability or feature parity. release-policy.js supabaseOnly=true; no reactivation of GAS.
- STEP-17 residual: evidence upload for PAY_DUE absent; real-account finance and STEP-14 remain OPEN/DEFERRED. Do not close STEP-18 or STEP-19 on CI alone. STEP-19/20 release gates need real evidence and explicit cutover approval.

## Scope of candidate

Only CMS frontend/transport guards and existing unit regression additions. No backend, database, configuration flag, actual publishing, paid AI, or payment change. Rollback: revert candidate on main through reviewed PR, no DB reversal. Full candidate CI and owner approval before merge.
