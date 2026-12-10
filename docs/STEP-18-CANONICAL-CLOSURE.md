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

## PR #208 installed default-OFF — 10 Dec 2026

Production migration 20261210084529_gasbola_canonical_platform_club_edit_default_off applied from PR #208 exact head 13b5518f617aa0dea413138dc55542a51513d243. Merge main f7f0796de8f23ed6230a63a9464423131d04aca8; Pages run 48507744193 SUCCESS. Both RPCs installed, private definer/public invoker with empty search_path, anon/authenticated/service_role/PUBLIC EXECUTE false. Read function MD5 e9b89d4d5fd23a61cf04ce8024b42de3, private edit MD5 5d47f2135a9391619b710c9b8439249e. Club digest unchanged 712c321c96e5ea08541cf3771bfc7d3c (5 clubs incl demo); 0 edit receipts. Frontend flag false. Exact applied SQL and rollback archived using actual migration version; never rerun production migration. Security advisor returned no new edit RPC finding (not blanket security certification). Real transaction acceptance and separately authorized activation not done.

Next: canonical platform website publication candidate in supabase/candidates/canonical-platform-publication (no activation); suspension status and private club assets/gallery remain open.
