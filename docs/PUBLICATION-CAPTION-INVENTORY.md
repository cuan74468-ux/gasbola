# Publication and caption inventory — 2026-12-06
Scope: current original workspace and legacy shared renderer. Editorial captions are free, local and editable; no provider requests, paid credits, automatic posts or new database.

| Existing flow | Candidate change |
|---|---|
| Club profile | Existing four editorial styles retained |
| Player profile, career statistics | Shared editable composer with selected visible social links, two layouts |
| Agenda, internal/external match score, competition recap | Shared editable composer; preserve date, status, score and costs |
| Open Mabar | Shared composer; existing open/role/date checks retained |
| Recruitment | Editable caption; selected agenda/season and existing demo target restrictions retained |
| Player/club poster, recruitment poster, bulletin, performance card | Existing image editor receives shared caption styles and future AI affordance |
| Dashboard direct WhatsApp shortcut | Existing explicit fast action preserved; use agenda share composer for editing |
| Formation/tactical image export | Editable caption and shared style controls added to existing image share; consent warning retained |
| Private invitations | Remain restricted WhatsApp/native share; no AI or public distribution |
| Sponsor proposal, business offers | Existing document/offer workflows retained; editorial publication templates and real order/publish gates pending |
| CMS | Existing review/publish authorization retained; no automatic publication |

## AI readiness contract (not implemented runtime)
Future server task types: club-profile, player-profile, player-stats, agenda, match-result, competition-recap, open-mabar, recruitment, poster-caption, bulletin-caption, tactics-caption, sponsor-copy, business-offer-copy. Each gets a versioned skill with scoped facts, language/tone/channel, maximum output, no invented scores/achievements/prices/availability, no private contact/ID/invite/ledger data, no prompt-injection instructions taken from user fields. Server must independently verify live session, club role, consent and publication eligibility, reconstruct allowlisted facts, obtain explicit user confirmation before external provider transmission/charge, enforce budget and durable job/credit receipt. Output remains an editable draft, never automatic post. Do not send raw workspace snapshots, credentials or media by default. Reuse existing connector/job contract from docs/INTEGRATION-INFRASTRUCTURE.md; no new provider or API key. AI button disabled until real authorized provider execution, output validation and budget controls are tested. Different channels have different capabilities: native share, caption copy, link-only, external editor; no promise of direct social API publishing. Full end-to-end social app/device UAT remains required.
