# Dashboard refinement audit — 2026-12-05
Baseline b3576f95ca7a49021bf4fdd12945e8234614e15c. CI 47527130367 and 47527012173 failed at pilot-parity-browser.cjs checkSeasonNavigation (missing Lihat season). The dashboard audit is source-level; no authenticated live browser evidence.
## Implemented
- Restore independent active-season link even when an agenda exists; reuse openSeasonList.
- Exclude a completed agenda only if every linked competition has completed fixtures; avoid hiding unfinished competitions.
- Matchday tools: writable authorized internal agenda may open existing compWizard; otherwise roster uses team route and match center uses agenda route. Read-only does not introduce a write.
- Scope RSVP status to current club and agenda, show own row first and prioritize pending/queued; normalize unknown statuses.
- Use one shared balance calculation for both owner cards, no role expansion. No new financial writes.
- Compact duplicated workspace context and identity, shorten mobile labels while preserving accessible names, retain role-dependent navigation and desktop.
- Extend real original-renderer fixture assertions. Legacy season test kept intact. Align intentional mobile chrome expectations.
## Remaining gates
CI, responsive visual inspection, real owner and member UAT; persistent Supabase mutations still disabled unless separately verified and approved. No RSVP deadline or notification data available. No database, auth or authorization changes. This is not a complete product/security/migration audit or production-ready claim.
