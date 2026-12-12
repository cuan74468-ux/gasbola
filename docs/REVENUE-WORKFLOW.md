# Revenue workflow — output contract

> **Arah produk aktif (4 Desember 2026):** [Product Masterplan](PRODUCT-MASTERPLAN.md) berlaku untuk pengembangan baru. Dokumen ini tetap rekaman keputusan/versi pada tanggal asal; fakta audit dan pembatasan keamanan tidak dihapus. Manual gratis lengkap, AI kontekstual berbayar opsional, output nyata dan pemisahan revenue klub/platform menjadi standar baru.
Existing GAS v1.9.33; no schema, provider or live payment changes.
- Open Mabar: existing agenda → open guest slots → guest directory listing → share invitation → review guests. Only open future non-archived agenda can be shared. Demo is labeled; no external registration link in demo.
- Membership: draft program → dues cycle → actual unpaid/paid status and cash workflow → invite members when allowed. Draft price is not automatically a bill.
- Season/tournament: competition flow → official match results → share recorded result. Never infer official results from beta.
- Sponsor: draft name and planned value → preview → TXT proposal export. Negotiation terms remain to be confirmed. No contract, invoice or acceptance implied.
- Merchandise, academy, venue: draft → preview → TXT export; no stock/booking/order fulfillment claims. Academy can access schedule.
- Content: existing creative studio for posters, bulletin, recruitment and CMS. Dedicated creative publishing pipeline remains a separate task.
- Future commercial completion requires stable order schema, publish state, buyer and fulfillment flow, durable idempotency, verified payment and ledger reconciliation. PR67 remains offline; never conflate draft export with activation.
- Existing authorization guards; no new API mutations. Device UAT still required.

## v1.9.34 internal catalogue pilot
Existing business core reused. Root businessRecords is intentionally not placed in clubs so older generic projections do not disclose order data. Default disabled via GB_BUSINESS_ENABLED and explicit GB_BUSINESS_CLUB_ALLOWLIST. Only approved registered club members; no demo or platform admin route. Three categories (merchandise, academy, venue) have internal catalog draft, member-only publication, self order at confirmed unit price, stock/capacity guard, unpaid invoice export, cancellation. Sponsor remains proposal; Mabar, membership and competition stay on existing workflows. Global limits: 10 clubs, 20 products/club, 100 orders/club, 200 orders total. Existing dispatcher retains lock, revision, bounded receipt and atomic write. No cash/payment/fulfillment or external publication integration. Do not enable until exact CI and editor audits pass, and user approves pilot club. Existing v1.9.33 remains rollback baseline only before enabling writes; after activation require audited rollback plan preserving root records and write freeze.

## STEP-21 candidate — Revenue Open Mabar navigation
Revenue uses the existing canonical agenda and guest journal, not a parallel listing. Correct the non-dispatched guestAdmin action to guestManage. Revenue listing and share use the existing club scope, OPEN/date/archive/external-result/competition eligibility, feature, role, writable/private-setup and publication consent conditions. Private club shows Owner publication action or existing registration management without sharing. No invoice, payment, revenue posting, public publication, database or grant change. Manual guest cost remains descriptive, not evidence of payment. Candidate CI and hosted acceptance required.

## STEP-21 candidate — Open Mabar registration state recap
The guest directory allows a new application only if no recorded application exists or its status is WITHDRAWN or REJECTED, matching the existing canonical bridge. CANCELLED and unknown states cannot display a misleading application CTA. The existing manager panel reports counts and terminal history from the currently projected roster only; these are not payment, invoice, revenue, or complete historical-ledger evidence. Cost remains descriptive. No new RPC, schema, publication or payment activation. Full CI and hosted acceptance remain required.

## STEP-21 candidate — Membership and finance
Membership shows the existing finance write capability before offering creation of a dues cycle; read-only managers retain access to the canonical finance page. Registration/program drafts do not create invoices. Recorded dues are summarized across the available projection by paid, unpaid and free states; amounts are receivable/settled bill values, not cash balances. All actual cash movements, manual receipts and corrections remain in the existing canonical journal. No new data model, RPC, permissions, activation or migration. Exact-head CI and hosted acceptance required.
