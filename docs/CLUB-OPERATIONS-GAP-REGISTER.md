# GASBOLA — club operations gap register (4 December 2026)
Scope: community football, mini soccer and futsal; client reference tester / reference club. Review actual main action inventory and existing tests, not a claim of live acceptance. Use internal club rules, not a claim of federation compliance. Existing feature flags and production safety gates remain. No second database or duplicated module.

| Flow | Existing contract | Gap / acceptance |
| --- | --- | --- |
| Club creation, identity, invitation, approval | club.request/review/settings, club.join, profile, photo opt-in | Owner handover and verified account linking for playerOnly without history duplication; no automatic merge by name |
| Roster, roles, membership | roster.add/rename/status, member.review/status, role request/review, profile/jersey | Align retirement across account and manual roster; preserve locked attendance and completed history; pending role revocation; audit actor/reason |
| Training and match booking | day.create/edit/close/reopen/cancel/archive/restore, guest and RSVP queue | Distinguish training/meeting vs matchday, recurring agenda/reminder, venue booking confirmation and cancellation; no external booking implied |
| Season and competition | season.create/plan/admission/add/absence/replace/restore/close/reopen; round-robin, team draw, fixture add/remove/reschedule | Archive completed season with history intact (current archive denies any competition), explicit postponed/abandoned/forfeit resolution, competition-specific tie-breaks; no fictitious goals to record forfeits |
| Matchday | clock, roster, goal/assist/own-goal/save, edit/void/finish/reopen, MOTM, clean sheets | Clarify own-goal credit, verified actual participants, event correction history, multi-period/half-time/timeout, cards/fouls/substitutions where relevant; no automatic disciplinary or league rules |
| Stats and standings | FINISHED only, career flags, session MOTM | Completed vs provisional, publish only reviewed results; tie-break policies and archive visibility; no duplicate counting |
| Finance | cycles, dues, due.pay/reverse, cash.expense/reversal, business offers/orders/unpaid invoices | Evidence, separate club and platform ledger, income beyond dues, reconciled payment/partial/refund and permissions; no auto-paid from screenshot, no real payment activation |
| Growth | manual proposal, creative prep, assets, connector/credit infrastructure | One actual end-to-end provider after verified output/storage/consent/cost control; DANA merchant referral terms independently verified; member/public separation |
| Governance | authenticated roles and club scoping, revision/receipts, synthetic atomic failures | Real UAT two users/two devices, backups/restores, active GAS/Pages parity, incident handling; no release based solely on CI |

Sources for distinction between configurable community rules and formal competition rules: IFAB Law 7 https://www.theifab.com/laws/latest/the-duration-of-the-match/ ; The FA grassroots portal role guidance https://grassrootsdiscipline.thefa.com/support/solutions/articles/48001225990-which-roles-allow-access-to-the-england-football-portals . UK examples are reference only, not Indonesian obligations. Club-specific practices need validation with reference tester; don't hardcode 11-a-side assumptions for futsal or mini soccer.

Immediate patch: shared retirement function protects official results, locked attendance, archived/cancelled agendas and competition-bound season entries; only future open RSVP and unbound season entries released. Closed unbound RSVP requires reopen before retirement. Existing member status action remains compatible with old clients; reason recorded when supplied. UI asks reason and explains scope. Tests exact GAS auth, atomic failure, replay and history retention. Remaining items not implemented by this patch. Prioritize P0 identity linking, completed season archival, exceptional fixture outcomes, real UAT and recovery; then P1 training/venue workflows, verified finance and creative vertical slice. No paid activation or live change.

Follow-up completed season archival: existing lifecycle now distinguishes completed competition archive from cancelled unplayed season, preserves participants and all result/stat data, guards reopen/add-fixture/session-MOTM until restoration, adds feature projection and archive UI. Integrity requires every linked fixture FINISHED. Exact GAS regression covers authorization, atomic failure, replay, retention and restoration. No migration; deployed backend needs matching version before opening feature. Historical completed agenda archive and exceptional match outcomes remain separate gaps.

Release regression fix: CI 47324709907 unit PASS but browser suite timed out on existing unplayed season confirmation Batal/Ya, hapus. Preserve previous destructive confirmation for unplayed season and plan clear; use standard configuration confirmation for completed archive, not destructive copy. No test bypass.

## Acceptance contract alignment — 5 December 2026
Source: Founder-provided MASTER PRODUCT REQUIREMENTS & USER ACCEPTANCE CONTRACT (sections A–U), 5 December 2026. This augments the existing register, not a replacement masterplan. Evidence is implementation/test scope, not live UAT acceptance.

| Contract / UAT | Existing candidate | Remaining acceptance gate |
| --- | --- | --- |
| C1 / UAT-01–02 | OAuth, limited club projection, full-page agenda editor | Regular club creation/settings, external match and default format/venue, real timed task |
| C2–4 / UAT-03–06 | Existing atomic roster+RSVP RPC; new agenda-context UI, stable ID and search; in-place attendance refresh | Real two-device roster reuse, duplicate names, official goal history, capacity/queue, rapid checklist, unknown-outcome recovery after reload |
| C5–8 / UAT-07–08 | Season league/roster/formation candidate | Agenda-centered draw and formation, full format support, visual drag/drop, minimum eligibility explanation |
| C9–17 / UAT-09–12,17 | Matchday, revisions, fixture schedule/replacement and result projections | Real official two-device match, all stats, exception rules, contextual navigation, archive and correction parity |
| D / UAT-18 | Existing shell, hero, tabs, 8-item pages, full-page basic editors, isolated demo read | Owner regular/demo full capability parity; UI acceptance, light/dark and mobile/desktop, no excessive nesting |
| E/F / Q1 | Identity/role/roster and sports foundations | Club onboarding/recruitment/approval/handover and all operational workflows |
| G/H / UAT-13,Q2,Q6 | Legacy creative assets/editor foundation, private media migrated | Actual manual output workflow and contextual AI versioned skills; paid AI remains OFF |
| I/J / Q3–5 | Manual ledger and DANA status, payment guard | Offers/referral/merchant, sponsor/merchandise/etc end-to-end, durable finance recovery, verified provider terms |
| K/L / Q7–8 | Legacy admin/CMS, existing STATUS/HANDOFF | Growth and admin parity; no blanket private access |
| M/N/O / UAT-14–16,Q9–10 | 54 migrations, 14 private objects, SQL rollback rehearsals, three authenticated identities | 2 identities, independent restore, freeze, strict permanent import, actual UAT, approval and rollback window; no GAS shutdown yet |

No UAT-01–18 or Q1–10 is declared accepted based solely on synthetic tests. No unresolved rules in R are decided on behalf of Founder or reference tester.

Follow-up C5/C6/D1: agenda-scoped plan, eligible participant count, automatic competition generation and linked team/match/results panel implemented on candidate. Actual community minimum, visual formations, guest approval, network recovery and real UAT remain open.

Follow-up 5 Dec: shared agenda/season formation board now connected to existing manage_club_formation_draft, touch/pointer and keyboard position controls. Dedicated adapter mock PASS; 3 existing SQL rollback regressions PASS. Actual browser/touch and UAT-08 not accepted yet; official participant assignment and historic integrity remain backend-authoritative. Full acceptance contract is preserved verbatim in the existing private Drive work document.

C10–16 / UAT-09–13: candidate agenda now scopes event entry to a selected team, corrects the same official event with a reason, uses server minutes during a running clock and renders the official standing and player metrics. Approved members can preview and download a team-score text recap. Touch browser regression with synthetic data and SQL rollback evidence are recorded in STATUS. Real two-device acceptance, team logos and the creative poster/version workflow remain open.


P0 C11/C13: candidate journal for uncertain match-event ADD persists original request/event UUID and revision in same-tab sessionStorage, blocks new match writes, and offers explicit recovery. New simulated lost-response regression added; CI and actual browser acceptance pending. Cross-device/server receipt recovery, finance and attendance still open; no cutover.
