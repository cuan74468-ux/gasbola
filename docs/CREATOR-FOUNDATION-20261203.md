# Creator Workspace foundation — candidate v1.9.27

> **Arah produk aktif (4 Desember 2026):** [Product Masterplan](PRODUCT-MASTERPLAN.md) berlaku untuk pengembangan baru. Dokumen ini tetap rekaman keputusan/versi pada tanggal asal; fakta audit dan pembatasan keamanan tidak dihapus. Manual gratis lengkap, AI kontekstual berbayar opsional, output nyata dan pemisahan revenue klub/platform menjadi standar baru.

Authority: private GASBOLA masterplan 3 December 2026. Club Creator setup before recruitment; DANA-first affiliate monetization is the platform strategy. No provider access, affiliate code, payment processing, or checkout is enabled by this release.

## New behavior
- Owners may prepare closed future season drafts even while another season registration is open. Only one open registration per club remains allowed; members cannot enroll in closed drafts.
- Existing club identity, settings, seasons, calendar, invitation, preparation, initial standings and squad logo workflows remain intact.
- A prepared plan supports one anonymous positional layout per team (5–11 slots). Coordinates bounded 5–95, integer, no names/IDs. Owner/Match Admin in the same approved club can save; members and outsiders cannot. Format changes clear stale layouts (UI confirmation); plan shrink removes only unused slots; archive retains history. Full matching real squad size applies stored positions at competition creation, goalkeeper ordered first where present. Otherwise the official formation remains editable; no phantom participants or stats.
- Owner sets default goal/assist career counting for subsequent match finalization, including external results. Existing results remain unchanged; match-specific selection overrides defaults. Raw score and standings unaffected.
- Private Business Center for Owner/Treasurer. Owner edits one draft per category, up to eight: membership, Open Mabar, season, tournament, sponsor, merchandise, academy, venue. Integer IDR 0–10 million per draft. Payment preference: undecided, DANA Bisnis, existing QRIS, or transfer. No invoice, live QRIS, merchant activation or referral attribution. Ledger totals reflect recorded cash only.
- Existing users and legacy backend remain compatible via creatorDrafts feature flag. No database migration or reset.
- Older backend cannot read newer fields safely for all actions; do not downgrade blindly after new writes.

## Release gate
1. Exact candidate CI PASS (unit and mobile single-owner scenario), main CI/Pages verified.
2. Owner confirms backup matches live revision before replacing existing Code.gs with cumulative v1.9.27. Run auditPilotRelease against live data, auditCreatorSetup (isolated in-memory single-owner fixture, no database writes or demo account), and auditDemoCuanHoki while demo access is enabled. The new smoke replaces demo as the primary functional acceptance scenario; it does not authorize deleting protected demo data. Preserve original deployment ID and all Script Properties.
3. Deployment separately approved. UAT with reference tester/reference club before member invitation: all configuration surfaces, reload persistence, one-owner workflow, player restrictions; then invite actual participants.
4. Before referral activation: official founder referral code/link and account-specific terms, allowed promotion, eligibility, commission reconciliation; no API or payout assumed. DANA-first onboarding and merchant-specific QRIS, invoice, payment evidence, verified ledger, dedupe, private Affiliate Center remain follow-on work. No paid integration without cost/KYC approval.
5. reference demo retirement, public creator portfolio, full merchant settlement and live external timeline remain planned. Retain existing protected demo data until controlled migration.

Evidence: PR #41. Never declare commercial GO based solely on CI. 
