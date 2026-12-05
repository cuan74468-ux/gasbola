# GASBOLA original parity extension — candidate only

This is a staged, **not installed** database extension. The existing database and public deployment have not been changed.

- Existing RPC bridge covers 73 of 87 original commands, including 3 limited invite/guest commands. This count is NOT runtime readiness.
- This SQL candidate implements 12 remaining mutations and a narrow read contract: bio, social, club settings, business draft, private setup flag, platform identity edit, official formation, four sparring operations.
- Two deliberately blocked commands: player-photo visibility (must integrate opt-in Storage authorization and revocation), club suspension/reactivation (existing schema permits ARCHIVED, not SUSPENDED; archive must not be substituted).
- Private setup flag is NOT complete private workspace parity. Existing draft agenda/season RPCs still enforce APPROVED status. Do not enable the private setup feature until preapproval draft semantics are implemented and verified.
- Existing original bridge still needs atomic agenda/season+plan creation, read projection for rejected/pending memberships, public guest offer discovery, durable write recovery, all media and other original transport paths. No go-live claim.
- Source read audit: no regular/demo sparring, club settings/social, profile bio/social in reconciled raw snapshots. Preserve migrated business draft fallback (do not overwrite it with defaults).
- Formation schema change is additive in meaning, but changes existing numeric column types; review dependencies and test on an isolated PostgreSQL/Supabase test instance before applying. No user data should be modified. Validate every row with constraints.
- SQL test requirements: role separation (owner, match admin, treasurer, member, nonmember, platform admin), demo denial, anonymous/expired session denial, cross-club IDs, same-request replay and conflict, stale revision, private/public social filtering, input validation, slot capacities, concurrency, round-trip formation coordinates 0–100 and tenth precision, sparring lifecycle, financial draft isolation.
- Never deploy a candidate by merely toggling the frontend feature flags. Run CI and actual browser test against an isolated database; reconcile existing source data and obtain release approval.
