# GASBOLA original parity extension — candidate only

This is a staged, **not installed** database extension. The existing database and public deployment have not been changed.

- Existing RPC bridge covers 73 of 87 original commands, including 3 limited invite/guest commands. This count is NOT runtime readiness.
- This SQL candidate implements 14 remaining command handlers, including opt-in photo sharing and reversible club suspension. All 87 source command names now have either existing-RPC mappings or staged extension mappings; this is NOT 100% runtime parity.
- Photo sharing and suspension require isolated SQL, Storage authorization/revocation and all existing write-path checks before installation. No existing production status or photo access was changed.
- Private setup flag is NOT complete private workspace parity. Existing draft agenda/season RPCs still enforce APPROVED status. Do not enable the private setup feature until preapproval draft semantics are implemented and verified.
- Existing original bridge still needs atomic agenda/season+plan creation, read projection for rejected/pending memberships, public guest offer discovery, durable write recovery, all media and other original transport paths. No go-live claim.
- Source read audit: no regular/demo sparring, club settings/social, profile bio/social in reconciled raw snapshots. Preserve migrated business draft fallback (do not overwrite it with defaults).
- Formation schema change is additive in meaning, but changes existing numeric column types; review dependencies and test on an isolated PostgreSQL/Supabase test instance before applying. No user data should be modified. Validate every row with constraints.
- SQL test requirements: role separation (owner, match admin, treasurer, member, nonmember, platform admin), demo denial, anonymous/expired session denial, cross-club IDs, same-request replay and conflict, stale revision, private/public social filtering, input validation, slot capacities, concurrency, round-trip formation coordinates 0–100 and tenth precision, sparring lifecycle, financial draft isolation.
- Never deploy a candidate by merely toggling the frontend feature flags. Run CI and actual browser test against an isolated database; reconcile existing source data and obtain release approval.

## Extension candidate integration checkpoint
- Actual catalog confirms existing `clubs_status_check` and `participant_formation_pair` names, integer coordinate types, and 14 existing participant rows; 0 currently positioned, 0 invalid under proposed widened bounds. This is data preflight only, not migration approval.
- Optional fourth receipt family `original_extension_requests` is now included in candidate receipt lookup using fixed SQL and bound actor/request; the original three-family contract still works if extension is absent. Cross-family collisions remain ambiguous. Neither candidate is installed.
- Explicitly revoke service_role grants on newly created private extension tables/functions and public wrappers. Existing replacements retain their existing grants.
- Disposable PostgreSQL CI fixture mirrors observed dependency column contracts and two altered checks. Added synthetic tests of all 14 extension actions, role separation, private social/draft/photo consent, suspension/reinstatement, coordinate decimals, receipt collision and rollback. This is not a full migrated Supabase or Storage RLS replay. Full schema dependency checks, real role/Storage UAT and atomicity/concurrency gates still required. Pending private setup only tests flag persistence, not preapproval agenda/season support. No production flag change.

## Browser-persistent recovery candidate
- Original mutation journal is separated from session-scoped auth storage. The browser entry passes localStorage and an exclusive per-account Web Lock (nonblocking acquisition); unavailable storage or lock blocks dispatch. A legacy same-tab marker is honored; conflicting markers are not cleared. Only the request UUID is persisted. No cross-device or cleared-browser-storage recovery is claimed; server receipt, full database replay and actual multi-device UAT remain release gates. All live write and receipt flags remain unchanged.
