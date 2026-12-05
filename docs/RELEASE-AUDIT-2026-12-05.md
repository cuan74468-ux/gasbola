# GASBOLA release audit — 2026-12-05

Baseline 5fc9f4d. Pages deployment run 47532967410 succeeded; CI runs 47532447214, 47532759977, 47532967928 failed on the closed Club news panel. Earlier Supabase browser tests passed in these runs. No assertion of authenticated live end-to-end readiness.

## Corrections
- Profile panels use exclusive native disclosure, same-club rerender preserves selection, cross-club content remains scoped.
- Announcement heading visible in panel summary, content accessible on open. Tests exercise new disclosure instead of assuming full page is expanded.
- Jersey and consented squad portrait reads start on disclosure, not eagerly. Existing storage authorization unchanged.
- Unknown club admission is not presented as open.
- CI runs all browser checks after successful setup even if another browser check fails; failures remain failures. This does not itself gate GitHub Pages publishing.

## Remaining gates
- Verify latest complete CI and Pages deployment, all roles on real devices, computed contrast on each route, authenticated jersey CRUD. Operational Supabase mutations still read-only; notification and email OTP not activated. No new schema/auth/payment mutations. Do not mark production ready until verified.
