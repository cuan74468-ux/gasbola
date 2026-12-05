# GASBOLA — Product Masterplan (active)
Decision 2026-12-04 (founder approved migration direction before formal pilot): BUILD · MANAGE · CREATE · MONETIZE · GROW. A club development platform for football, futsal and mini soccer. The owner builds, operates, creates and grows; GASBOLA provides the tools. Core manual workflows are complete and free within real capacity; optional contextual AI uses transparently priced credits. Club revenue and platform revenue are distinct. No forced paywall for basic completion. Prior conflicting product plans are historical; safety, data and audit evidence remain binding.

## Workflow contract
Input → editor → manual or AI → review → output → save/version → authorized publish or handover → monitoring. One canonical source of club facts and one editor per asset/output type, with contextual shortcuts. Draft, exported, shared, published, ordered, paid and fulfilled are different states. No invented statistics, charges, public URLs or payment evidence. Manual completion must not require credits. AI artifacts remain editable and reusable. A task is complete only when the intended output is usable and the next action is explicit.

## Product lifecycle
| Phase | Workflows | Usable outputs |
| --- | --- | --- |
| BUILD | Club/player identity, photo, logo, jersey, rules, staffing | Reusable approved assets, profile, brand kit |
| BUILD | Recruitment brief, creative, publication, applications, selection | Recruitment material, approved roster |
| MANAGE | Agenda, attendance, guest slots, squads, competition, results | Shared agenda, attendance, match records, standings |
| MANAGE | Dues, cash, adjustments, reconciliation | Bills, receipts, traceable reports |
| CREATE | Media planning, poster, bulletin, editing, CMS | Exported media and scoped publication |
| MONETIZE | Sponsor package, proposal, outreach, negotiation, agreement, delivery | Proposal PDF, reviewed contract, invoice, deliverables report |
| MONETIZE | Mabar, membership, merchandise, academy, venue, events | Active catalog/listing, reservations/orders, invoice, fulfillment |
| GROW | Evaluation and planning | Actual performance and growth report |

## Shared infrastructure
- Target: Supabase PostgreSQL as sole authoritative transactional database, Supabase Auth with Google, private Storage, transaction/RPC or Edge Functions and scoped realtime where required. Preserve existing frontend and tested domain logic; no compulsory framework rewrite. GitHub remains source of truth. Select commercial-compatible hosting after cost/terms review (Cloudflare Pages candidate, Vercel Pro alternative). GAS/Sheets remain legacy rollback/read-only and optional exports after controlled cutover. Never have two independent writable authoritative stores. No unlimited or permanently zero-cost promise.
- Private asset catalog: stable IDs, owners/scope, consent, type/size, checksum, version and immutable references, authorized export and explicit publishing. No personal photos automatically public; no keys or real user records in public repo.
- Shared manual editors: image crop/resize/adjust, document structured fields/templates, reusable club branding. Use real output formats. Sponsor contract is a reviewed draft until both parties approve; not automatic legal agreement.
- AI engine: task/prompt version, capability-based provider routing, minimal consented context, server-side keys, immutable quote in integer credits, explicit confirmation, atomic reservation, idempotent job/receipt, validation, durable output, capture once on success under stated policy or release/refund once; ambiguous provider outcome requires reconciliation, never blind retry. Provider cost, quota, rate limits, cancellation, retention, audit and margin tracked. Gemini, DeepSeek, Claude are candidates by capability, not universal image/video providers.
- Credit ledger append-only and separate from club cash, IDR purchase/payment, commissions and settlement. Admin controls task/model/provider, limits, pricing, job/audit, reconciliation. No prices or provider contract invented. DANA Bisnis referral remains an option subject to founder link, official terms, verified attribution and separate approval. No pooled merchant funds.
- Roles: Owner club scope, Match Admin sporting operations, Treasurer authorized finance, Player own data; platform admin does not inherit club access. Demo fully isolated, no external spend or live transactions. Public projection allowlist only; explicit consent for third-party data.
- UX: football-management style, compact mobile-first, responsive desktop/tablet, light/soft black, clear output and next action, no repeated cards, no redundant inputs, no jargon. Contextual manual/AI entry in same editor.

## Execution order and gates
M0: retain existing live pilot as migration source; defer formal expanded pilot. Verify account/project choice, cost, runtime, flags, exact active snapshot/asset/account schema, backup and restore. No paid service or production mutation without separate approval.
M1: build migration preflight and relational schema with tenant isolation, stable legacy ID mapping, constraints, granular concurrency and append-only financial/credit records. Inventory all legacy actions; preserve cross-club sparring, demo segregation and history.
M2: implement Google identity mapping (never email-only account linking), authentication/authorization, RLS and private Storage. Test cross-club denial, role revocation, signed media access, rollback and migration parity with synthetic data before authorized real import.
M3: migrate BUILD/MANAGE vertical slices and all required legacy capabilities to the new backend. Preserve UX, improve workflows; prove roster, attendance, two-device matchday, history, cash and role parity.
M4: CREATE: reusable assets, manual editors, save/version/export/publish, then one approved AI gateway with provider routing, skill/prompt versions and credit controls. External calls off by default.
M5: MONETIZE: one complete Open Mabar manual workflow, then catalogue, membership, sponsorship and other approved business flows; invoice, verified manual payments, fulfillment, refund and reporting. Do not turn on external payments or paid AI without approval.
M6: GROW, Super Admin, CMS, product-level security and operational controls. End-to-end acceptance tests for every required workflow, failure/replay tests, mobile/tablet/desktop, backup/restore, cost and capacity checks.
M7: controlled cutover only after independent review and owner approval. Freeze legacy writes, final private export/import and reconciliation, switch endpoint and hosting, monitor; rollback must reconcile post-cutover writes before reopening legacy. Formal real-user pilot after migration readiness, commercial launch after separate UAT and service approval.
Each stage requires verified evidence, not merely CI. No new duplicate repo/masterplan, no real data or credentials in public Git. Existing live source remains untouched until cutover approval.

## Current verified baseline (2026-12-04)
Repository main `85952a4a5c918cfcd081f2ba16a937bdb022def7`, PR90 merged; main CI 47330034301 and Pages deployment 47330032594 success. GAS v1.9.35 last confirmed by owner screenshot, not independently rechecked. Claude ZIP audit: 258 unit tests pass; 33 gaps, including snapshot 600k character limit, global lock/revision and incomplete business/AI flows; capacity forecast is assumption, not measured load. No real account UAT or commercial activation verified. Migration branch is a candidate, not a deployed system. See STATUS.md for runtime history.
