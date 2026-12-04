# Business transaction candidate — internal phase

This module is NOT loaded by current app.html or GAS. It is a pure candidate for catalog/order/invoice rules, not a second database or deployment. Use existing club aggregate, role and revision boundaries. No automatic migration of existing businessDraft. Explicit migration/validation and audit of current STAGING snapshot required.

- Owner may create/edit/archive drafts; only approved Owner activates an internal offer. ACTIVE does not mean published. Treasurer may read and place/cancel internal orders for approved club members.
- Stable offer IDs, immutable order price snapshot, integer IDR, capacity reservation and cancellation; free orders do not generate invoices. Existing dues and cash unchanged. No payment confirmation, fulfillment or refund implemented here.
- Adapter must reuse existing GAS lock, actor and receipt/digest mechanism; reject stale revision and cross-club requests, persist returned state and audit in one batch. Do not deploy this source before integrity schema, bundle sync, UI, migration and runtime gates. Review size limits and privacy, ensure backup current regular/demo. Before membership billing, link existing dueId and prevent double counting; do not activate membership checkout in this candidate.
- External buyers, product variants, multi-item cart, expiry, manual verified receipts, ledger integration, refunds, ticketing, public catalog and DANA/affiliate remain future gates. No provider calls or credentials.

## Integrity gate (4 Dec 2026)
The isolated candidate rejects malformed aggregate, duplicate IDs, invalid historical price snapshots, invalid reservations, orphan/duplicate invoices and any paid state (payment is intentionally unsupported). Manual player identities never confer business access. Both projection and mutation validate the aggregate; cancellation preserves historical order data. The live generic club projection must explicitly remove businessCore from unauthorized roles before integration. No payment or merchant activation. No change to existing due/cash records.
