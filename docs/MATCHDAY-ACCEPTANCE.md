# GASBOLA — reference tester matchday acceptance

Status: production release #190 installed; real-account acceptance NOT RUN. This document is an evidence checklist for an actual club event, not a simulation or a directive to create fictional production data.

## Evidence baseline
- Production migration 20261209123759, activation 2fe08c4, Pages run 48303761526 successful.
- Exact-head candidate CI 527/527 JS tests; SQL candidate and guarded rollback PASS.
- 4 regular clubs, 0 regular competitions/fixtures; all 30 stored fixtures are demo (28 finished). One scheduled demo fixture #30 has a recorded home goal with null stored scores. No finalized score discrepancy. No automatic rewrite without confirmed source.

## One real event, end-to-end
| Gate | Expected result | Evidence | Status |
|---|---|---|---|
| A01 | Actual authorized club account opens the same workspace UI; no demo-only or legacy backend route | Club role, route, screenshot | NOT RUN |
| A02 | Real agenda/RSVP and participants persist after reload; correct eligibility and team assignment | Agenda/competition ID | NOT RUN |
| A03 | Real fixture date/time, team names/logo and formation persist; edit affects intended fixture only | Fixture ID, reload | NOT RUN |
| A04 | Explicit starters/cadangan and rule settings persist; roster change requires clearing draft before kickoff | Receipt and reload | NOT RUN |
| A05 | Kickoff locks lineup; timer and active counts agree across authorized devices; no unauthorized mutation | Receipt, two device views | NOT RUN |
| A06 | Actual goal/assist/save and cards are recorded once; non-playing card does not add appearance; invalid actions rejected in CI, not fabricated live | Actual event receipts | NOT RUN |
| A07 | If a real substitution occurs, active roster changes, score/assist unchanged; if no real occurrence, mark not observed | Actual event receipt | NOT RUN |
| A08 | If a real dismissal occurs, active count drops; authorized replacement only when configured and permitted by officials; otherwise not observed | Actual event receipt | NOT RUN |
| A09 | Finalize real result, actual appearances, MOTM/clean sheet where applicable; reload and compare standings/player history | Finalization receipt and screenshot | NOT RUN |
| A10 | Share factual result; correct account/club scoping; no paid AI/payment invocation | Shared text and route | NOT RUN |

No invented sporting event in production. Negative-path coverage uses existing isolated CI only. Any condition that does not occur in real play is NOT OBSERVED, not a forced test. Report actual defect with fixture ID, observed/expected, reproduction and receipt. Preserve evidence and no credentials. Owner accepts actual workflow before expansion; a single real event cannot establish all optional rule variants. Manual official authorization is not automatic FIFA two-minute/goal exception enforcement.

## Recovery
Disable originalDismissalReplacementCandidate first if UI needs containment; preserve prior events and rule configuration. SQL rollback is guarded and must not run destructively after replacement/policy history exists. Escalate actual defect with safe forward fix. No paid AI or payment activation.
