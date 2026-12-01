# V035 — Football Career & Club Experience
Candidate only. Baseline / rollback: 661328e8bff0204d0efac3bb479c0f7483f64dea.
## Benchmark and adaptation
- Konami eFootball Dream Team: https://www.konami.com/efootball/en/page/dreamteam — player identity, details, progression, team management.
- PES 2021 player-details and tactics examples: https://pesmastery.com/pes-inspire/ and https://www.gamesradar.com/pes-2021-review/ — grouped attributes, roster and position hierarchy.
- Original GASBOLA palette (pitch green, warm off-white, lime accent), single football identity surface, flat editorial sections, responsive player and club profiles. No game assets, ratings, trademarks or fictional real-club data.
## Implemented scope
- Player profile: club scope, existing editable name/username/city/position/jersey, approved memberships, actual completed-match counts, last five appearances and outcomes when team snapshots establish side.
- Club profile: logo, ID, venue, jersey colors, membership status, competitions, completed fixtures, approved roster by position; scoped read-only member dossier. Existing owner and member actions retained.
- Separate career poster and weekly editorial JPEG layouts. No new public profile or persistence of temporary pose photos.
- New read-only projections consume existing authorized payload. No API, Sheets, GAS deployments, auth, or billing changes.
## Acceptance and remaining gaps
- CI syntax/unit/Playwright gate; additional projection tests cover cross-club and suspended club scope, unplayed fixtures and missing data.
- Actual visual review at 360/390/768/desktop and multi-account real UAT required. No readiness or visual-quality claim until checked.
- Long biography, height, dominant foot, player skills, honors, transfer chronology, persistent high-resolution pose and audience consent require versioned server schema, media storage policy and approval. Do not invent them. No synthetic skill ratings or ranking. Position counts are distribution, not tactical lineup.
- Existing 1.9.8 backend candidate and deployed version need separate verification; V035 only changes frontend. No change to real club or member records.

## V035 follow-up — Player Attributes
The Share Statistics action now generates a distinct original 1080×1350 JPEG with full-pose photo, cumulative totals, six observed match-frequency attributes, radar and bar chart. Percentages are per finished appearance with recorded events; win uses known team assignment only. Missing denominators show —, never zero rating. No overall skill rating, speed, passing accuracy or tackling scores are inferred. Text sharing remains optional. Native image share is explicit, with download fallback. Test scope: multi-club fixture, image export and no mutations. No backend or production data changes.

## Follow-up — tactical board
Progressive setup: 18 formations across futsal, mini soccer and football; four scenario dropdown templates; one or two visible teams; independent formation and player count (1–5/7/11), drag or tap-to-move, keyboard nudges, arrows, undo, optional names and numbers from authorized active-club roster, PNG export. Anonymous custom layout stored only in current page memory; no names persisted. No changes to official lineups, club records or GAS. Browser test expanded for template selection, custom counts, single-team view, roster naming and anonymous template reload. Actual mobile touch UAT still required.
