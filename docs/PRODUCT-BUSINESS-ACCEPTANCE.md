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

## Founder visual acceptance — Jersey Generator (13 December 2026)
Founder supplied a mobile GASBOLA profile screenshot showing individual front-view red home and white away jersey product cards on light neutral backgrounds. This is the minimum visual quality and usability benchmark, not an instruction to copy the sample colors, number 7, fictional marks or sponsors. Required: photorealistic professional sportswear catalog render; full unclipped collar/sleeves/hem, straight-on centered garment, natural cloth/folds/stitching, clean light studio background and restrained shadow, sharp edges and faithful authorized club/sponsor marks, consistent scale between main/away/goalkeeper slots. No poster, text overlay, visible person/mannequin or extraneous objects. Home/away/goalkeeper are separate designs/slots. Retain the existing single 16:9 front-left/back-right generation contract and require independent non-overlapping panels with safe margins. The primary club card must show only the front view, portrait approximately 4:5, using deterministic client/server derivation with contain/padding rather than stretching or clipping; back view and full concept remain reviewable separately. Never publish or replace a live club jersey automatically. Owner reviews, approves the specific slot and can regenerate/revise under explicit new quote/consent. No extra provider generation merely for card formatting. If reference marks, fit, panel separation, visual detail or card usability fail, reject the draft and do not label it approved. Real AIport output quality and mobile card UAT required before commercial activation. Current lock prompt strengthened in candidate; portrait derivation/slot assignment and actual provider UAT are still OPEN. AIport docs https://aiport.id/docs list 3:4 and 16:9 but explicitly do not support 4:5; preserve 16:9 generation until a versioned single-front product is separately approved, derive portrait locally. No paid request or new pricing.

Implementation update: deterministic 800x1000 WebP front/back portrait derivation and explicit owner slot application implemented in candidate, existing two-slot private bridge only. Keeper design is downloadable; no unsupported third slot. Real output visual quality, concurrent replacement semantics and actual authenticated slot application UAT remain open.

## Founder-approved AI service product contract — 13 December 2026
The Founder explicitly approved Creative Studio as a professional outcome-first service center, with context-specific AI wrappers across BUILD, MANAGE and GROW. Jersey is a reference implementation, not the full scope. The user buys a finished usable outcome, not a manual design tool. All products use existing gateway, canonical data, versioned skill/prompt, server credentials, AIport, credit ledger, explicit quote/consent, recovery and human approval. Factual overlays must use deterministic composition from authorized canonical data; model creativity must not rewrite scores, names, prices, standings, availability, sponsor commitments or financial records. Reference consent and privacy are mandatory. Manual editor is optional; not a required step to finish a purchased outcome. Service catalog is product metadata, not execution authority.

### Existing 32 canonical skill routes — output and entry acceptance
| Phase | Skill | Service | Contextual entry | Required outcome | Current limit / gate |
|---|---|---|---|---|---|
| BUILD | `identity.logo` | Logo klub | Profil klub | Identitas logo orisinal; siluet jelas, terbaca pada ukuran kecil. | Konsep gambar; nama dan tanda harus diverifikasi. |
| BUILD | `identity.jersey` | Jersey Generator | Profil klub / Jersey | Mockup katalog depan/belakang, kartu 4:5 siap ditinjau. | Referensi berizin, review dan slot canonical. |
| BUILD | `identity.brandGuide` | Panduan branding klub | Profil klub | Palet, tipografi, karakter dan panduan pemakaian identitas. | Pedoman teks; bukan paket aset grafis. |
| BUILD | `identity.bio` | Profil & filosofi klub | Profil klub | Narasi profil, visi dan deskripsi profesional. | Identitas faktual, tanpa prestasi rekaan. |
| BUILD | `identity.playerBio` | Biodata pemain | Profil pemain | Biodata olahraga dan headline profesional. | Hanya identitas yang disetujui. |
| BUILD | `identity.photo` | Foto pemain profesional | Profil pemain | Foto profil olahraga dengan identitas subjek tetap. | Editing foto berizin; adapter aset belum lengkap. |
| BUILD | `recruitment.onboarding` | Panduan anggota baru | Anggota | Panduan aktivitas, aturan dan prosedur anggota. | Draf panduan; tidak menerima anggota otomatis. |
| MANAGE | `club.announcement` | Pengumuman klub | Jadwal / Publikasi | Pengumuman ringkas beserta tindakan yang jelas. | Tanggal, tempat dan status faktual. |
| MANAGE | `agenda.training` | Program latihan | Jadwal latihan | Rencana latihan, pemanasan, drill dan pendinginan. | Saran latihan sesuai kapasitas. |
| MANAGE | `competition.preview` | Preview pertandingan | Jadwal / Pertandingan | Narasi pertandingan berdasarkan fixture. | Fixture resmi diperlukan. |
| MANAGE | `competition.report` | Laporan pertandingan | Hasil pertandingan | Ringkasan skor dan kejadian pertandingan resmi. | Data pertandingan resmi diperlukan. |
| MANAGE | `competition.tactics` | Analisis taktik | Skuad / Formasi | Saran strategi, peran dan penyesuaian. | Saran, bukan perubahan susunan resmi. |
| MANAGE | `media.poster` | Visual dasar pertandingan | Jadwal / Hasil pertandingan | Latar desain untuk materi olahraga. | Belum menjadi poster faktual siap pakai. |
| MANAGE | `media.bulletin` | Buletin klub | Publikasi | Editorial, rangkuman hasil dan agenda berikutnya. | Data kegiatan dan hasil resmi diperlukan. |
| MANAGE | `finance.summary` | Narasi laporan keuangan | Keuangan | Interpretasi laporan kas berdasarkan total resmi. | Tidak membuat transaksi atau saldo baru. |
| MANAGE | `report.narrative` | Narasi laporan klub | Laporan klub | Ringkasan fakta, observasi dan tindak lanjut. | Sumber canonical diperlukan. |
| GROW | `recruitment.caption` | Caption rekrutmen | Rekrutmen | Pesan perekrutan dan ajakan mendaftar. | Tidak menjamin penerimaan. |
| GROW | `recruitment.poster` | Visual dasar rekrutmen | Rekrutmen | Konsep gambar kampanye perekrutan. | Detail faktual siap-publikasi belum dikomposisikan. |
| GROW | `agenda.mabar` | Publikasi Open Mabar | Open Mabar | Informasi agenda, kuota, biaya dan cara daftar. | Data agenda dan kebijakan canonical diperlukan. |
| GROW | `media.caption` | Caption pemasaran | Publikasi / Bisnis | Caption sesuai kanal, fakta dan ajakan. | Tidak membuat klaim atau tautan palsu. |
| GROW | `media.calendar` | Kalender konten | Publikasi | Rencana editorial dan jadwal publikasi. | Rencana, bukan publikasi otomatis. |
| GROW | `sponsor.proposal` | Proposal sponsor | Sponsor | Penawaran B2B, manfaat, deliverables dan ketentuan. | Draf profesional; bukan kontrak final. |
| GROW | `sponsor.contract` | Draf kerja sama sponsor | Sponsor | Ruang lingkup, kewajiban dan ketentuan komersial. | Wajib review manusia/hukum. |
| GROW | `sponsor.outreach` | Pendekatan sponsor | Sponsor | Pesan penawaran yang personal dan profesional. | Tidak mengirim pesan otomatis. |
| GROW | `sponsor.deliveryReport` | Laporan sponsor | Sponsor | Rekap manfaat dan bukti pemenuhan. | Bukti pelaksanaan canonical diperlukan. |
| GROW | `membership.offer` | Penawaran membership | Membership | Manfaat, tarif, periode dan pendaftaran. | Ketentuan membership canonical diperlukan. |
| GROW | `merchandise.listing` | Deskripsi merchandise | Merchandise | Deskripsi produk, spesifikasi, harga dan cara pesan. | Katalog dan stok canonical diperlukan. |
| GROW | `merchandise.photo` | Foto katalog merchandise | Merchandise | Foto produk realistis dengan detail sesuai referensi. | Editing referensi produk berizin belum lengkap. |
| GROW | `academy.program` | Program akademi | Akademi | Materi penawaran program dan pendaftaran. | Jadwal, biaya dan pelatih canonical diperlukan. |
| GROW | `venue.offer` | Penawaran lapangan | Venue | Informasi fasilitas, tarif dan pemesanan. | Ketersediaan canonical diperlukan. |
| GROW | `development.plan` | Rencana pertumbuhan klub | Bisnis klub | Prioritas, tindakan dan indikator pengembangan. | Rencana, bukan jaminan revenue. |
| GROW | `media.video` | Video promosi klub | Promosi klub | Klip promosi sesuai brief dan identitas berizin. | Klip dasar; video final berfakta/branding perlu komposisi. |

### Distinct finished products still requiring output/context implementation
These are acceptance gaps, not new active skills or false aliases for background generators. Implement on existing engine with versioned contracts; no parallel provider, ledger or database.
| Phase | Product | Context | Required outcome | Open gap |
|---|---|---|---|---|
| BUILD | Club Cover Generator | Identitas klub | Banner siap pakai dengan logo dan ukuran kanal | identity.brandGuide tidak menghasilkan gambar. |
| BUILD | Player Card Generator | Profil pemain | Kartu foto, identitas dan statistik resmi | Perlu komposisi data dan foto berizin. |
| MANAGE | Matchday Poster | Jadwal | Poster fixture lengkap, logo, tanggal dan lokasi | media.poster hanya latar. |
| MANAGE | Match Result Poster | Hasil pertandingan | Skor akhir resmi dan identitas kedua tim | Perlu komposisi hasil canonical. |
| MANAGE | Starting Lineup | Skuad / Match Center | Formasi dan pemain resmi yang terbaca | Perlu snapshot formasi dan aset. |
| MANAGE | Man of the Match | Hasil pertandingan | Poster penghargaan dengan foto dan penghargaan resmi | Perlu data penghargaan canonical. |
| MANAGE | Klasemen & Statistik | Kompetisi | Infografis klasemen, statistik dan pencapaian | Perlu data resmi dan layout deterministik. |
| BUILD | Player Announcement | Profil / Skuad | Poster pemain baru atau pencapaian terverifikasi | Perlu peristiwa resmi dan izin foto. |
| GROW | Open Mabar Poster | Open Mabar | Poster agenda, tarif, kuota dan CTA aktual | Perlu context adapter dan komposisi. |
| GROW | Recruitment Campaign | Rekrutmen | Poster rekrutmen siap publikasi | Perlu komposisi detail resmi. |
| GROW | Sponsorship Kit | Sponsor | Proposal berformat profesional dan media kit | Draf teks existing belum setara kit final. |
| GROW | Branding Kit | Identitas klub | Paket logo, palet, banner dan panduan konsisten | Perlu orkestrasi hasil existing. |
| GROW | Merchandise Campaign | Merchandise | Materi katalog dan promosi produk aktual | Perlu foto, data produk dan komposisi. |
| GROW | Promosi membership, akademi, venue & turnamen | Bisnis klub | Materi promosi siap digunakan berdasarkan penawaran resmi | Perlu konteks dan output visual spesifik. |

Each product must pass: scoped canonical inputs and rights; exact output brief and format; model/price verification and confirmation; private receipt/recovery; output fidelity and deterministic factual composition; user review/edit or controlled revision; direct export/opt-in application to canonical destination; real UAT and measured economics. Never infer full product readiness from code or a CI pass. Pricing and payment remain separate Founder approval. Do not replace an existing skill with an unrelated service, silently broaden permissions, or require a general canvas for a ready-to-use output. Current candidate adds grouped service catalog, clear outcome/limitations and role-filtered selection; specific new finished-output contracts remain open.

## Founder-directed creative teardown (13 December 2026)
Founder rejected the accumulated Creative Studio, canvas editor and AI tool presentation and authorized a clean reconstruction. Canonical customer UI now retires all legacy creative design/editor, generic AI composer, legacy visual preparation and inline AI tool launch paths. Existing route aliases lead to one honest transitional services shell, not a functional paid catalog. Existing deterministic sporting publications, manual announcements, tactical board, official profile/asset management, business and finance remain available. No customer AI production from this shell; no pretend generators, no generic editor prerequisite. Private creative projects and assets retained; authorized owners can list and download a verified read-only JSON backup (referenced images embedded) using existing canonical library. No new project writes, migration, delete, provider call, price or storage changes. Admin policy/billing/credit diagnostics remain separate. Old engine/skill/editor source and low-level tests retained as recoverable engineering evidence, not endorsed UX. Legacy noncanonical path remains archived under existing Supabase-only release policy. Rebuild next within STEP-22 as a small set of coherent outcome-specific vertical slices (context, required assets, quote/consent, professional output, deterministic fact composition, review/recovery/application), using existing canonical security/ledger/AIport only. No claim of full product completion; actual UAT/activation still open.

## STEP-22 outcome contracts — first reconstruction increment
31 distinct outcome contracts now define BUILD/MANAGE/GROW discovery, scoped to personal, club management or owner. Each declares required inputs, target deliverable and destination; existing engine references are technical dependencies only, never authorization or a claim of sufficient output. No fake generator, generic prompt, external provider call, new persistence, or payment. Contract-only cards are disclosure panels, not executable tools. First vertical implementation must connect exact canonical source, scoped references, quote/consent, validated finished output and recovery/application; no service is production-verified merely because it is listed. Preserve the reset archive and existing manual features. This increment does not satisfy actual output UAT or archive hosted recovery.
