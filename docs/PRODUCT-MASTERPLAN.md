# GASBOLA — Product Masterplan (active)
Decision 2026-12-04: BUILD · MANAGE · GROW. A club development platform for football, futsal and mini soccer. The owner builds, operates, creates and grows; GASBOLA provides the tools. Core manual workflows are complete and free within real capacity; optional contextual AI uses transparently priced credits. Club revenue and platform revenue are distinct. No forced paywall for basic completion. Prior conflicting product plans are historical; safety, data and audit evidence remain binding.

## Workflow contract
Input → editor → manual or AI → review → output → save/version → authorized publish or handover → monitoring. One canonical source of club facts and one editor per asset/output type, with contextual shortcuts. Draft, exported, shared, published, ordered, paid and fulfilled are different states. No invented statistics, charges, public URLs or payment evidence. Manual completion must not require credits. AI artifacts remain editable and reusable. A task is complete only when the intended output is usable and the next action is explicit.

## Product lifecycle
| Phase | Workflows | Usable outputs |
| --- | --- | --- |
| BUILD | Club/player identity, photo, logo, jersey, rules, staffing | Reusable approved assets, profile, brand kit |
| BUILD | Recruitment brief, creative, publication, applications, selection | Recruitment material, approved roster |
| MANAGE | Agenda, attendance, guest slots, squads, competition, results | Shared agenda, attendance, match records, standings |
| MANAGE | Dues, cash, adjustments, reconciliation | Bills, receipts, traceable reports |
| GROW | Media planning, poster, bulletin, editing, CMS | Exported media and scoped publication |
| GROW | Sponsor package, proposal, outreach, negotiation, agreement, delivery | Proposal PDF, reviewed contract, invoice, deliverables report |
| GROW | Mabar, membership, merchandise, academy, venue, events | Active catalog/listing, reservations/orders, invoice, fulfillment |
| GROW | Evaluation and planning | Actual performance and growth report |

## Shared infrastructure
- Keep current no-build GitHub Pages, existing GAS and Sheets pilot; never duplicate live database. Measure storage/latency/quotas, validate per-club partition and restore before scale. Large binary assets/job workloads may require a separately reviewed adapter; no unlimited or permanently zero-cost promise.
- Private asset catalog: stable IDs, owners/scope, consent, type/size, checksum, version and immutable references, authorized export and explicit publishing. No personal photos automatically public; no keys or real user records in public repo.
- Shared manual editors: image crop/resize/adjust, document structured fields/templates, reusable club branding. Use real output formats. Sponsor contract is a reviewed draft until both parties approve; not automatic legal agreement.
- AI engine: task/prompt version, capability-based provider routing, minimal consented context, server-side keys, immutable quote in integer credits, explicit confirmation, atomic reservation, idempotent job/receipt, validation, durable output, capture once on success under stated policy or release/refund once; ambiguous provider outcome requires reconciliation, never blind retry. Provider cost, quota, rate limits, cancellation, retention, audit and margin tracked. Gemini, DeepSeek, Claude are candidates by capability, not universal image/video providers.
- Credit ledger append-only and separate from club cash, IDR purchase/payment, commissions and settlement. Admin controls task/model/provider, limits, pricing, job/audit, reconciliation. No prices or provider contract invented. DANA Bisnis referral remains an option subject to founder link, official terms, verified attribution and separate approval. No pooled merchant funds.
- Roles: Owner club scope, Match Admin sporting operations, Treasurer authorized finance, Player own data; platform admin does not inherit club access. Demo fully isolated, no external spend or live transactions. Public projection allowlist only; explicit consent for third-party data.
- UX: football-management style, compact mobile-first, responsive desktop/tablet, light/soft black, clear output and next action, no repeated cards, no redundant inputs, no jargon. Contextual manual/AI entry in same editor.

## Execution order and gates
P0: maintain v1.9.33, actual role/device UAT, roster/attendance, backup and runtime restore, capacity. Do not interrupt Diki or impersonate accounts.
P1: machine-readable workflow registry (this slice), output contracts and honest implementation inventory.
P2: first manual vertical slices: profile/photo and sponsor proposal; private asset/version model; usable export and reuse.
P3: credit ledger and job state machine, provider adapters and admin configuration; dry-run/fault injection, explicit cost approval before real calls.
P4: recruitment/media publishing and sponsor lifecycle, negotiation, approval and report.
P5: internal product pilot, real checkout, payment verification, reconciliation, fulfillment; independently approve provider/merchant.
P6: growth measurement, scaling and controlled migration.
Each slice requires manual completion test, AI opt-in test when available, role/club isolation, stale/replay/failure tests, mobile and desktop, backup/rollback and actual UAT before claiming completion. No live deployment with failed CI. Existing GAS updates require separate owner approval. No paid provider or payment activation without explicit decision.

## Current verified baseline (2026-12-04)
Frontend fa0130a3b11d8648c226207f3a9067492b8dde7b, PR84 CI and Pages success. GAS v1.9.33 confirmed by owner screenshot; four editor audits pass; Studio external disabled per owner report. PR85 v1.9.34 catalogue is draft, not live; previous CI failed version assertions, corrected but must retest. PR67 and PR74 remain candidates. Spreadsheet restore verified, runtime recovery/UAT and commercial activation not complete. Status OPEN BETA.
