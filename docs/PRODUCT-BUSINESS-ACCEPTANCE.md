# Product and business acceptance contract
Founder mandate 12 December 2026. Existing STEP-18–24, FIN-12/13 and final acceptance remain authoritative; this document is the product acceptance overlay, not a new roadmap or a new runtime architecture.

## Product
GASBOLA enables people to build, manage and grow football, futsal and mini soccer clubs. BUILD acquires, MANAGE retains, GROW creates club value and recurring demand for GASBOLA services. Core sporting operations are not to be impaired to force AI conversion. Club revenue and GASBOLA revenue are separate ledgers, metrics and ownership. Never equate draft, projection, order, invoice, received funds, or provider usage with settled revenue. Free/paid entitlements, credit prices, packages and any commission require Founder-approved policy and verified unit economics.

## Acceptance matrix (engineering evidence is not real UAT)
| Journey | User outcome and concrete workflow | Existing checkpoint | Open acceptance evidence |
| --- | --- | --- | --- |
| Discover / register | Understand benefit, register, enter actual workspace with no unnecessary barriers; no misleading claims | Final UX / STEP-24 | Real account signup and responsive landing/auth review |
| BUILD | Create private club before recruiting; identity, logo, jersey, rules, invite and explicit public consent; personal facilities accessible within existing scope | STEP-18/22; final UX | Real owner, private/public revoke, identity and jersey review |
| MANAGE | One agenda, RSVP, team draw, formation, match events, official result, statistics and history, cash/iuran | Existing sporting closure, FIN-12 | Owner and member real lifecycle and historical integrity |
| GROW: Open Mabar | Select eligible agenda, quota, fee, publish with consent, promotional material, registration, approve, manual receipt or approved checkout, cancel, reconcile | STEP-21 FIN-12 | Real scoped registration and receipt/reversal/settlement; publication gate |
| GROW: membership | Define benefits, create period/invoices, invite, verify receipts and renewal; no double charge | STEP-21/24 | Manual cash, entitlement, renewal/revoke and receipts |
| GROW: sponsor | Package, target partner, proposal/media kit, negotiated terms, fulfillment evidence, invoice/receipt where supported | STEP-21/22/23/24 | No fabricated audience/agreements; genuine export and receipt |
| GROW: catalog | Merchandise, academy, venue, season/tournament offers; draft -> approved availability -> order -> invoice -> receipt -> fulfillment/cancel, within existing authorized scope | STEP-21 FIN-12/STEP-24 | Capacity, concurrency, cancellation, settlement/export, real UAT |
| AI products | Goal-specific wrapper from contextual entry and central catalog; structured brief, consented private references, fixed skill/version, quote, explicit confirm, receipt/recovery, review/revise, private result and opt-in use/download | STEP-22/23 FIN-13 | Jersey priority; actual provider pricing/model, reference ownership/revoke, result quality, no duplicate dispatch/capture |
| GASBOLA monetization | Approved service catalog, quote and entitlement, customer credit package purchase, durable credit ledger, capture/release, refunds/renewal, independent revenue/cost/margin reconciliation | STEP-23/24 | No live pricing assumptions, credit cash equivalence, payment or activation before approval |
| Founder operations | Product pricing, model routing, cost, usage, credit, support and actual financial reports with audit trail; privacy/security, recovery, hosting cost | STEP-18/23/24 | Least privilege, actual provider and payment reports reconciled, no fabricated KPIs |
| Final release | Responsive and cohesive light/dark UX, actual account roles and real end-to-end outcomes, backup/rollback, support/privacy, verified release | STEP-20/24 / final UAT | Founder approval; no go-live from CI alone |

## Operating rules
Keep one canonical Supabase backend and existing AI Production Engine/AIport. Preserve existing data, source, permission boundaries, default-off flags and manual free fallback. No new demo simulation or parallel database. No fake status, placeholder KPI, payment, provider request, deployment or publication merely to demonstrate monetization. No force push, merge/deploy without approval. Acceptance requires actual user outcome; record exact commit/CI and separately live UAT evidence. For each change assess acquisition, retention, club benefit, monetization, cost/margin, usability, privacy and rollback. Do not mark entire journeys complete simply because individual CI steps pass.

## Current verified baseline and gap
Exact baseline d1f5f87c828bd27556f3823a0f7d66ed197d78d5: both CI runs 48979805809/48979801887 SUCCESS 57 app + 11 PostgreSQL each. Candidate source has dashboardOpportunities but canonical compact dashboard did not call it; business flows and promo credits exist but commercial customer checkout is not active; Jersey v2 is fail-closed with local-only references. Existing STEP-22 S22-02B reference/ledger integration remains open. STEP-20 NO-GO and all release gates remain. Do not treat this contract as proof of implementation.
