# GASBOLA — Client requirements revision, 1 Dec 2026
Status: requirements baseline for next implementation; not a release claim. Source: owner-provided client chat and reference screenshots on 1 Dec 2026. Do not publish screenshots, personal identities or client club records in this public repository.

## Superseding product requirements
- Rename Skor & Info to Jadwal Main. Admin creates single-session play (configurable teams and number of matches) or internal league (configurable days, matches and teams); specify dates and times.
- Club membership capacity up to 100; separate monthly internal-league season enrollment from club membership. Enrollment first come first served among eligible players; admin configures season participant count, dates (one month as initial use case), and schedule linkage. No fixed four-day league or 28-member club limit in the new design.
- Add Profil page: club identity, info and individual statistics per joined club: appearances, goals, assists, saves, man of the match, performance. Reference shows club logo, invite code, roster, cash, venue, jerseys, profile/logo settings, member management and switch club.
- Schedule view: upcoming and completed history, date/time, venue, match type, format, attendance, present/cancel and management/score/formation controls. Reference shows Open Mabar status switch for outside players and a standings view.
- Admin edits team name/logo, match order, jersey colors. Scope club identity and internal squad identity separately. Schedule management includes add match, finalize match/session, standings, goals and stats.
- Match event entry: goal, own goal, save; player/keeper selection, optional assist for normal goal, optional minute and note. Member statistics update from recorded events. MOTM and performance requested; their selection and scoring rules not yet specified.
- Preserve previous platform requirements: Google sign-in, free player directory, PRO team management free during testing, platform verification, scoped permissions, cash, spin, sparring, provider/payment/WA gates, mobile native style and original owner artwork.

## Proposed implementation contract (engineering decisions, not client-confirmed details)
- Distinct entities: verified global account, club membership, season, season enrollment, matchday/session, internal squad, fixture, lineup/participation, match event and MOTM award. Independent finance cycle; do not treat season admission as payment confirmation. Store effective club capacity and season capacity independently; retain optional position quotas (24 players/4 keepers as a preset only).
- Server-authoritative atomic first-come admission: unique season+member, approved club membership, eligibility and open enrollment window; count under lock, stable server timestamp/sequence, no oversubscription, retry idempotency, configurable goalkeeper/player quota if enabled. Decide waitlist, cancellation/replacement and fees before enabling real enrollment.
- Schedule supports single-session and league; configurable date/time per session, number of squads and fixtures, duration, venue and manual reorder with conflict/overlap checks. Preserve fixture IDs and historical roster snapshots; prevent modifications to finished fixtures except audited corrections. Default round robin 3/1/0 as reference; support flexible counts without asserting arbitrary schedule fairness.
- For events, normal goal increments scorer/team and optional same-team assist; own goal credits opponent score and own-goal statistic, not opponent player's goal or assist; save increments keeper/player save count without altering score. Require valid participating player, fixture scope, request ID uniqueness, audit and reversible correction. Appearances from actual recorded participation, not RSVP. MOTM method and performance formula TBD; never invent rating from unverified data.
- Public Open Mabar projection only opt-in session details and availability; no private roster, contact or finance exposure. Guest admission, capacity, eligibility and fee policy need explicit rules.
- Profile shows per-club/per-season stats with documented denominators; no mixing of clubs or unverified events. Navigation: Profil, Member, Jadwal Main, Spin, Sparring with club CMS and platform CMS accessible by role.
- Preserve V2 and V3 test rows. Introduce additive versioned migrations after schema audit, rollback and test plan. Use one authoritative domain per feature; avoid duplicating legacy implementations. Auth account/session tables separate; backend business API must derive actor from verified session.
## Acceptance
1. Club up to 100 approved members, 101st rejected; season cap independent and atomic under concurrent join. Duplicate join harmless; unauthorized access denied.
2. Single play and flexible league schedules; team count, date/time, number/order of matches editable with validation; history remains intact.
3. Goal, assist, own goal, save, actual participation, MOTM and scoped profile statistics; replay and correction tests; performance metric documented before use.
4. Team identity/logo/jersey, formations, match status and Open Mabar UI; private data and cross-club access tested.
5. End-to-end logged-in role tests and normalized persistence before production. No real payments or WA until separate approval.

## Current gaps verified against source
v3/community.js capacity hardcodes 24 outfield/4 GK; club roster is currently used for finance cycles. v3/domain.js spin supports 2–4 teams, league requires completed spin and active cycle, goal/assist only. v3/runtime.js prevents concurrent unfinished active league and binds spin/league to financial cycle. Existing V009 CMS/demo remains local. These contracts must be updated coherently, not by changing labels or constants alone.

## Client addendum 2 Dec 2026
- Jadwal: provide a delete action. Implement reversible archival of agendas without linked matches; preserve attendance, guest records and audit. Restoring returns a cancelled agenda to history, not an active booking.
- Rename Team/Season tab to Member season ini. Admin can add eligible members, record absence, choose replacement now or later, or restore an unreplaced absence; enforce capacity and GK/outfield quotas. Admin attendance override follows RSVP/queue rules and requires reason. Pre-draw roster only. After fixtures exist, future fixture-specific substitution requires a separate immutable participant snapshot design; do not edit existing results or historic rosters. No client screenshot or personal identity committed.
