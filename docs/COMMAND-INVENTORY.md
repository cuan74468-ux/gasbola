# GASBOLA — COMMAND INVENTORY (canonical F-01 source audit)

Status: candidate documentation, not runtime readiness. Baseline `b5c9ee0b55518191e179060cd4078e6b0ec35897`.
Date: 2026-12-06. No live SQL, flag changes, or cutover.

## Counting rules

Use `GasbolaLegacyBridge.inventory(domain,frontend)` from `assets/supabase/legacy-rpc-bridge.js` against `pilot/domain.js` and `assets/v043b/pilot.js`. Count distinct dotted case labels, intersect with the core and extension action sets. Transport is a different metric: literal api(...) route names, not domain commands.

| Metric | Count | Meaning |
|---|---:|---|
| Domain commands | 87 | Source case labels |
| Core compiler mappings | 73 | Explicit existing-RPC mapping; may be partial or gated |
| Extension mappings | 14 | Candidate write_original_extension; not verified installed |
| Unmapped names | 0 | Name coverage only |
| Core RPC names | 31 | Checked against captured 2026-12-05 signature fixture and client allowlist |
| Literal transport routes | 16 | Separate metric |

The historical 87/10/77 assertion has no reproducible counting method in the inspected inventory; do not use it for status. 73+14=87 is compiler name coverage, not a claim of functional parity. The last catalog fixture is historical; no current live catalog was queried in this task. No domain write is proven enabled in the canonical read-only Supabase workspace. Jersey Storage is a separately gated operation, outside the count.

Reproduce in repository (Node, for CI/developer use, not a manual owner step):

```js
const fs=require('node:fs');
const b=require('./scripts/legacy-rpc-bridge.cjs');
console.log(b.inventory(fs.readFileSync('pilot/domain.js','utf8'),fs.readFileSync('assets/v043b/pilot.js','utf8')));
```

Existing test: `tests/legacy-rpc-bridge.test.cjs` asserts 87/73/14, no unmapped names and exact 31-RPC fixture match.

## Actual routing and authorization gates

- `assets/supabase/release-policy.js`: supabaseOnly=false.
- `assets/supabase/preview-config.js`: migrationReadOnly=true, no originalWriteCandidate, no originalRequestStatus, no originalParityExtensionCandidate flags.
- `assets/supabase/app-config.js`: bare app.html without a Supabase session marker goes to legacy; bare with marker or ?uat=read/original goes to shared original read renderer. ?uat=original-write selects candidate mode but does not authorize writes. Invalid/repeated UAT fails closed.
- `assets/supabase/original-entry.js`: writeCandidate requires candidate route and explicit config true; view.originalWriteCandidate also excludes demo. Do not confuse UI parity with authorization. Synthetic Cuan Hoki preview remains isolated and never writes real club data. Same real-user renderer/rights by role and state, not demo-specific layout.
- `client.js`: compileSnapshot requires verified canonical UUIDs and snapshot epoch. Mutations use p_request and row revisions; originalWriteNames gates RPC names, not individual actions (one RPC can cover many). Auth/roles checked again by RPC. No fallback to GAS on rejection. Current candidate permits more commands than matchday; restrict the pilot by an explicit reviewed command allowlist before activation. Preserve backend server-side authorization; frontend flags alone are not a security boundary.
- `original-view.js` and original-entry feature gates: agendaConfiguration, manualSquads, fixtureReserves, seasonAdmission are not explicitly enabled in candidate assignment. openMabar depends on extension despite core guest RPCs. Verify UI controls and read data independently; no global feature flag blast.

## Matchday action matrix

All entries below are candidate/static, NOT tested on real accounts. P0 denotes blocking minimum matchday operations, P1 supporting operations. User-defined priorities are working order, not risk ratings. No payment, AI, sponsor or merchant implementation here.

| Priority | Domain action(s) | RPC | Constraint / gap |
|---|---|---|---|
| P0 | `day.create`, `day.edit` | save_club_agenda | Partial: rejects combined agendaPlan/preparation (ATOMIC_PLAN_NOT_MAPPED); core only. |
| P0 | `plan.configure` | save_club_agenda_plan / save_club_season_plan | Requires existing plan_teams; not an initial-plan creation path. |
| P0 | `roster.add` | manage_club_manual_roster / add_manual_player_to_club_season | Agenda and season contexts mutually exclusive. Existing receipt/revision contract. |
| P1 | `roster.rename`, `roster.status` | manage_club_manual_roster | Owner only; manual roster entries. |
| P0 | `day.adminRsvp`, `day.rsvp` | set_agenda_attendance | Row revision; self/manager distinct scope. |
| P1 | `day.close`, `day.reopen`, `day.cancel`, `day.archive`, `day.restore` | set_agenda_state | Existing agenda-level lifecycle; not a bulk reopen of finished fixtures. |
| P0 | `competition.create` | generate_club_competition | Requires persisted plan and exact plan/name/date/venue match; no silent fallback. |
| P0 | `competition.teams`, `competition.roster` | edit_club_competition_teams | Team identity and roster commands exist; manualSquads UI flag absent in candidate feature assignment. |
| P0 | `competition.addFixture`, `competition.reschedule`, `competition.swap`, `competition.removeFixture` | edit_club_fixture_schedule | ADD/RESCHEDULE require date+time stamp; optional UI time needs valid default. Actual lifecycle guards remain. |
| P1 | `match.clock` | manage_club_matchday | START/PAUSE/RESET. |
| P0 | `match.event`, `match.edit`, `match.void` | manage_club_matchday | GOAL/OWN_GOAL/SAVE; assist attached to GOAL; explicit event edit/void. |
| P0 | `match.finish`, `match.reopen` | finalize_club_match | Per fixture; actual played IDs, awards and goal/assist flags. Owner correction. |
| P1 | `match.replace`, `match.replace.undo` | manage_club_fixture_replacement | Existing pre-match replacement; fixtureReserves UI flag absent. |
| P1 | `match.sessionMotm` | set_club_session_motm | All fixtures on local date must finish; participant must have played. |
| P1 | `plan.formation` | manage_club_formation_draft | Draft points, requires persisted plan. |
| P1 | `formation.save` | write_original_extension | Uninstalled extension; do not enable entire extension for this. |
| P1 | `guest.configure`, `guest.review`, `guest.remove`, `guest.apply`, `guest.withdraw` | manage_club_agenda_guest | Core mappings; guest.apply needs guestOffers; openMabar flag tied to extension in original-entry. Approval rule held. |
| P1 | `external.result` | record_club_external_match | Existing external match facts/flags; supplemental reads required. |
| P1 | `club.edit`, `club.careerDefaults` | manage_club_identity / set_club_career_defaults | Club format and goal/assist defaults; duration/kuota default persistence not established. |
| P1 | `club.settings` | write_original_extension | Extension candidate; do not enable globally. |
| P1 | `season.create`, `season.edit`, `season.admission` | save_club_season | Combined leaguePlan/preparation rejected. |
| P1 | `season.plan`, `season.clearPlan` | save_club_season_plan | Existing season plan; separate from creation. |
| P1 | `season.add`, `season.join`, `season.leave` | manage_club_season_entry | Existing entry operations. |
| P1 | `season.absence`, `season.replace`, `season.restore` | manage_club_season_absence | Existing player lifecycle. |
| P1 | `season.close`, `season.reopen`, `season.cancel`, `season.archive`, `season.unarchive` | set_club_season_state | Existing season lifecycle. |

Other commands outside current implementation scope: `cash.expense`, `cash.reverseExpense`, `club.businessDraft`, `club.invite.rotate`, `club.join`, `club.request`, `club.review`, `club.setup.enable`, `club.social`, `club.withdraw`, `cycle.create`, `due.add`, `due.pay`, `due.reverse`, `member.identity`, `member.photoVisibility`, `member.review`, `member.status`, `member.withdraw`, `platform.club.edit`, `platform.club.status`, `profile.bio`, `profile.save`, `profile.social`, `role.request`, `role.review`, `role.withdraw`, `sparring.cancel`, `sparring.challenge`, `sparring.create`, `sparring.review`. Preserve them, do not enable or modify as part of this work.

## Blocking findings and ordered implementation

1. **F01-A — atomic creation/update.** Frontend newDay sends agendaPayload and initialPreparation in day.create. Bridge rejects nonempty agendaPlan/preparation; competition.create requires existing stored plan. Do not work around by dropping fields or making two unrelated requests. Design additive wrapper for existing save_club_agenda and save_club_agenda_plan in one transaction, with a single outer request receipt and deterministic distinct child request IDs (avoid receipt-key collisions); check actual row revision after each operation, no partial commit. Use existing validations, reject conflicting replay, stale revision and cross-club ID. Apply equivalent edit path only where lifecycle permits. First read full RPC definitions and migration dependencies. Deliver migration, rollback, isolated tests, no live execution.
2. **F01-B — durable recovery.** Existing three receipt families documented in P0-CONSOLIDATION (28 RPCs attendance, 2 identity, 1 finance; source trace not guarantee). client.js writes browser localStorage marker, uses Web Locks, queries staged get_original_request_status only if flag enabled. Existing receipt-status candidate is not verified installed; it checks a known UUID, not unknown cross-device pending intents. For matchday, validate server-owned request history/recovery without leaking payloads; never replay UNKNOWN or AMBIGUOUS. Do not change finance. No localStorage-only readiness claim.
3. **F01-C — minimal candidate scope and real UAT.** Include only reviewed matchday commands and required read projections; don't activate the 14-action extension to obtain one feature. Inspect exact SQL migration prerequisites and test role, stale revision, atomic rollback, retries, mobile reload, alternate device and auth session. Verify single canonical write path with source freeze and owner-approved cutover; no dual-write and no delete of legacy records.
4. **F01-D — contextual UI.** Same 4 tabs, direct attendance, add fixture modal, goal modal and MOTM. Matchday recap/publication already uses existing renderer; no new feature. Session-wide career toggle and session reopen are NOT existing RPCs, so preserve official statistics and do not create fake controls. Default club settings persistence and four required fields need explicit implementation/spec verification.

No decision taken on tie-break, WO/postponement, guest approval, off-roster goals, or score input window. ASSIST constraint discrepancy and changing capacity/duration after drawing remain separate requested follow-ups. No implementation until the relevant business decision or invariant is confirmed.

## Complete source inventory

### Core compiler (73)
- `cash.expense`
- `cash.reverseExpense`
- `club.careerDefaults`
- `club.edit`
- `club.invite.rotate`
- `club.join`
- `club.request`
- `club.review`
- `club.withdraw`
- `competition.addFixture`
- `competition.create`
- `competition.removeFixture`
- `competition.reschedule`
- `competition.roster`
- `competition.swap`
- `competition.teams`
- `cycle.create`
- `day.adminRsvp`
- `day.archive`
- `day.cancel`
- `day.close`
- `day.create`
- `day.edit`
- `day.reopen`
- `day.restore`
- `day.rsvp`
- `due.add`
- `due.pay`
- `due.reverse`
- `external.result`
- `guest.apply`
- `guest.configure`
- `guest.remove`
- `guest.review`
- `guest.withdraw`
- `match.clock`
- `match.edit`
- `match.event`
- `match.finish`
- `match.reopen`
- `match.replace`
- `match.replace.undo`
- `match.sessionMotm`
- `match.void`
- `member.identity`
- `member.review`
- `member.status`
- `member.withdraw`
- `plan.configure`
- `plan.formation`
- `profile.save`
- `role.request`
- `role.review`
- `role.withdraw`
- `roster.add`
- `roster.rename`
- `roster.status`
- `season.absence`
- `season.add`
- `season.admission`
- `season.archive`
- `season.cancel`
- `season.clearPlan`
- `season.close`
- `season.create`
- `season.edit`
- `season.join`
- `season.leave`
- `season.plan`
- `season.reopen`
- `season.replace`
- `season.restore`
- `season.unarchive`

### Staged extension (14)
- `club.businessDraft`
- `club.settings`
- `club.setup.enable`
- `club.social`
- `formation.save`
- `member.photoVisibility`
- `platform.club.edit`
- `platform.club.status`
- `profile.bio`
- `profile.social`
- `sparring.cancel`
- `sparring.challenge`
- `sparring.create`
- `sparring.review`

### Core RPC allowlist (31)
- `add_manual_player_to_club_season`
- `edit_club_competition_teams`
- `edit_club_fixture_schedule`
- `finalize_club_match`
- `generate_club_competition`
- `join_club_by_invite`
- `manage_club_agenda_guest`
- `manage_club_finance`
- `manage_club_fixture_replacement`
- `manage_club_formation_draft`
- `manage_club_identity`
- `manage_club_manual_roster`
- `manage_club_matchday`
- `manage_club_membership`
- `manage_club_role_request`
- `manage_club_season_absence`
- `manage_club_season_entry`
- `record_club_external_match`
- `request_my_club`
- `review_club_request`
- `rotate_club_invite`
- `save_club_agenda`
- `save_club_agenda_plan`
- `save_club_season`
- `save_club_season_plan`
- `save_my_profile`
- `set_agenda_attendance`
- `set_agenda_state`
- `set_club_career_defaults`
- `set_club_season_state`
- `set_club_session_motm`

### Transport routes (16; not command count)
- `ai.quote`
- `cms.asset.get`
- `document.list`
- `document.save`
- `library.get`
- `library.list`
- `library.saveImage`
- `library.status`
- `media.get`
- `pilot.mutate`
- `pilot.view`
- `studio.draft`
- `visual.cancel`
- `visual.jobs`
- `visual.plan`
- `visual.prepare`

## Evidence / release gates

Source paths: `pilot/domain.js`, `assets/v043b/pilot.js`, `assets/supabase/legacy-rpc-bridge.js`, `assets/supabase/client.js`, `assets/supabase/original-entry.js`, `assets/supabase/original-view.js`, `assets/supabase/{app-config,preview-config,release-policy}.js`, `tests/fixtures/original-write-rpc-contract.json`, `tests/legacy-rpc-bridge.test.cjs`, `docs/P0-CONSOLIDATION-2026-12-05.md`, `docs/ORIGINAL-PARITY-EXTENSION-GATE.md`, `docs/CUTOVER-OPERATOR.md`.

F-02 is defense in depth (P2) in independent PR #107. Do not block this document on it. F-01 remains P0. No live write/cutover authorized by this inventory. Actual RPC catalog, real account UAT, source freeze, backup/restore and approved rollback remain outstanding. Next: audit existing agenda core/plan RPCs and produce full atomic matchday creation candidate SQL, rollback and isolated tests.

## 2026-12-06 — bounded matchday pilot candidate

PR #109 merged after exact-head CI success (SQL apply/test/rollback/reapply and browser suite). Three atomic RPC candidates remain uninstalled, with distinct disabled dispatch flags. The first write pilot is explicitly limited to 47 sporting/profile/season domain actions; it excludes financial, guest, extension, platform, membership administration and unrelated provider activity. A separate originalMatchdayPilot flag is required, absent from live configuration. Agenda configuration requires both atomic create and edit flags; league planning requires atomic season flag. Existing server role/tenant checks remain authoritative. This UI gate does not revoke direct installed RPC grants and must not be represented as a server authorization boundary. Before activation, audit actual function grants, restore/freeze, receipt status and cross-device recovery, and test real accounts. No production write or legacy cutover authorized here.

## Revalidated source inventory — 2026-12-07

Baseline `19204414674a40babedab8621889b6f044f2d075`: extraction from current domain cases and bridge action arrays returned 87 domain commands, 73 intersecting core mappings (74 names in core array), 14 extension mappings, zero unmapped names, 16 literal API transport names. Live public write_original_extension is absent. Current flags differ from the historical snapshot above: canonical write/recovery/atomic/onboarding/finance/guest/settings/bio/social candidates are enabled in config; supabaseOnly remains false. Some former extension functions now have separate canonical mappings. The historical matchday table is not a current readiness certificate. See SYS-01–12 in STATUS.md for current audit gates. Canonical API dispatcher supports pilot.view, media.get, and eligible pilot.mutate; dedicated non-legacy adapters must be verified separately for all other transports.
