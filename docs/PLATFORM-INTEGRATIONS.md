# GASBOLA — Platform entry, approvals & provider integrations (1 Dec 2026)

> **Arah produk aktif (4 Desember 2026):** [Product Masterplan](PRODUCT-MASTERPLAN.md) berlaku untuk pengembangan baru. Dokumen ini tetap rekaman keputusan/versi pada tanggal asal; fakta audit dan pembatasan keamanan tidak dihapus. Manual gratis lengkap, AI kontekstual berbayar opsional, output nyata dan pemisahan revenue klub/platform menjadi standar baru.
Public homepage with original football/pitch branding, separate club demo and isolated onboarding/approval simulation. No real credential collection. No provider calls, charges, or outbound messages. Existing V3 workspace remains memory-only. Platform domain candidate tests trusted identity, superadmin approval, role escalation, payment evidence and notification dedupe; does not implement real sessions or GAS adapter.
## Auth & permissions
Google Identity Services is candidate: verify signature, audience, issuer, expiration and sub server side; CSRF/replay protection; user/session per account then club membership. WA verification separate, no raw PIN recovery. Superadmin allowlist configured privately, never from request payload. Owner club approval and every treasurer/match-admin elevation require platform review; member onboarding ACC remains club scope. Existing workspace demo role switching is explicitly fictional, not enforcing platform approval yet. Preserve 28 roster, cycles, leagues and all V2 evidence. 
## Payment
Mayar candidate supports invoices, dynamic QR and status lookup: https://docs.mayar.id/api-reference-v2/invoice/create.md ; https://docs.mayar.id/api-reference-v2/invoice/detail.md ; https://mayar.id/pricing . No provider account configured. Separate platform subscription from club dues; each club must have verified receiving merchant or explicitly approved settlement architecture; no pooled club funds by default. Validate KYC, merchant ownership, terms, fees and webhook signing version before enable. Create invoice server-side from authoritative due and merchant; persist provider ID + currency + amount; validate notification and independently fetch paid status via authenticated API; no trust redirect/body flags. GAS event doesn't expose arbitrary headers per https://developers.google.com/apps-script/guides/web ; if signature header required use secure receiver, or provider polling; no unsigned webhook money mutation. Reconcile under lock with idempotency and journal, including refunds/fees/net settlement before updating due and cash. All disabled until sandbox/runtime PASS and explicit approval.
## Notifications
Official WA Business Cloud API https://developers.facebook.com/documentation/business-messaging/whatsapp/overview ; opt-in, approved templates as required, budget and rate limits, provider credential stored server-side; queued reminders for dues, confirmed payment, match, sparring, approval. In-app and copy-to-WA fallback. No WhatsApp automation until consent, credentials, cost cap and delivery validation. Domain queue only, no actual trigger. 
## Storage plan, not applied
Map existing 18 V3 tabs before expansion: global accounts, membership roles, club verification requests, payment invoices/events and reconciliation, notification outbox/preferences. Keep separate from club dues/cash. No schema changes in this release. Need consistent transaction persistence and real auth adapter before user data. 
## Sources
https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
https://docs.mayar.id/llms.txt
https://mayar.id/pricing
https://developers.google.com/apps-script/guides/web
https://developers.facebook.com/documentation/business-messaging/whatsapp/overview


## Business infrastructure roadmap — 3 Dec 2026 (DANA-first)
Supersedes the earlier Mayar preference, not a claim of provider access. All 8 program categories are navigable in the business workspace. One draft offer per category persists in the existing club.businessDraft API; individual edit/delete and private preview do not create transactions. Owner edits; Treasurer reads and uses authorized cash/dues functions. Pending clubs can prepare drafts only; players and other clubs cannot access private offers. No provider credentials or external calls.
Next internal foundation (not implemented in this PR): stable offer IDs and draft/active/archived lifecycle; price snapshots, capacity/stock reservations and cancellation; order/registration linked to club, offer and customer; authoritative invoice with integer IDR amount and merchant reference; manual evidence review by authorized staff; one idempotent journal entry per confirmed receipt; correction/refund reversal rather than delete; reconcile linked dues without double counting; role/scope tests and backup/restore existing STAGING. Separate club funds from GASBOLA revenue and Founder affiliate referral. Drafts and unpaid invoices never enter actual cash. Sponsor agreements, merchandise delivery, academy enrollment and venue booking require their own fulfillment rules.
Provider adapters come after internal UAT: DANA Bisnis merchant ownership and official affiliate referral (no assumed commission or API access), QRIS/payment adapter, ticketing, notification/WhatsApp, delivery if needed. Explicit provider status/configuration, no secrets in frontend, idempotent verified callbacks or authenticated polling, sandbox before activation, no pooled funds, no fabricated referral commissions. Provider availability and terms require separate current verification. Existing GAS v1.9.29 and 39-tab STAGING remain unchanged for this frontend milestone.

## Studio Kreatif · kandidat backend 1.9.33 (4 Desember 2026)

Pengurus yang diizinkan dapat menulis pengumuman, menyunting hasil, lalu membawanya ke CMS klub. Saat menambahkan draf, teks editor sebelumnya dipertahankan. Pemilik klub memilih sendiri kapan menyimpan dan menerbitkan. Admin lapangan dapat membuat dan menyalin draf. CMS platform tetap terpisah. Studio ini menghasilkan teks pengumuman. Poster gambar, AI profil, tiket, pembayaran dan pengingat WhatsApp memerlukan integrasi tersendiri.

### Memilih penyedia dari browser

1. Seusai persetujuan rilis backend, buka proyek Apps Script GASBOLA yang digunakan saat ini. Buka **Setelan proyek → Properti skrip**. Masukkan kunci hanya ke properti untuk penyedianya. Batasi akses editor proyek. Pengelola GitHub dan anggota klub tidak membutuhkan kunci.
2. Pilih model teks yang sudah tersedia di akun penyedia. Isi nama model persis seperti tercantum di konsol penyedia. Untuk Gemini masukkan ID tanpa awalan `models/`.
3. Persiapkan pasangan berikut untuk penyedia yang ingin digunakan. Dalam tahap persiapan, biarkan `GB_STUDIO_ENABLED=false`.

| Pilihan | Kunci privat | Model |
| --- | --- | --- |
| GEMINI | GB_STUDIO_GEMINI_KEY | GB_STUDIO_GEMINI_MODEL |
| DEEPSEEK | GB_STUDIO_DEEPSEEK_KEY | GB_STUDIO_DEEPSEEK_MODEL |
| CLAUDE | GB_STUDIO_CLAUDE_KEY | GB_STUDIO_CLAUDE_MODEL |

Untuk kunci Claude yang memerlukan workspace organisasi, isi `GB_STUDIO_CLAUDE_WORKSPACE` dengan ID workspace yang disetujui. Isi `GB_STUDIO_PROVIDER` dengan satu pilihan di tabel. Gemini menjadi pilihan awal jika properti penyedia kosong. Mengganti penyedia atau model setelah backend ini terpasang hanya membutuhkan penyimpanan properti dan penyegaran halaman.

4. Isi `GB_STUDIO_CLUBS` dengan ID internal klub uji yang disetujui, dipisahkan koma. Isi `GB_STUDIO_DAILY_LIMIT` dengan batas platform 1–80 permintaan per hari WIB. Mulai dengan 1 untuk uji pertama. Tiap akun dibatasi lagi sebanyak lima permintaan per hari. Batas permintaan berbeda dari batas rupiah. Periksa harga model serta pengendalian biaya di akun penyedia sebelum membuka akses.
5. Pada **Pengelola → Integrasi**, periksa penyedia yang dipilih, model dan status tersimpannya kunci. Layar ini hanya menampilkan konfigurasi. Bukti koneksi memerlukan satu permintaan sah. Setelah backup terverifikasi, audit kompatibilitas, persetujuan deploy dan biaya, aktifkan `GB_STUDIO_ENABLED=true` untuk klub uji. Buka **Studio kreatif → Tulis pengumuman dengan AI**. Gunakan catatan umum tanpa data anggota. Periksa nama penyedia, beri persetujuan, buat dan tinjau satu draf. Cocokkan satu pemakaian dengan konsol penyedia. Simpan ke CMS hanya jika diperlukan.
6. Untuk berhenti, ubah `GB_STUDIO_ENABLED=false`. Permintaan baru berhenti; permintaan yang sudah dikirim dapat tetap diproses penyedia. Draf dan konten lama ditangani oleh CMS biasa. Gunakan versi frontend sebelumnya jika perlu. Evaluasi data serta kompatibilitas sebelum mempertimbangkan perubahan versi GAS.

Pengiriman berisi instruksi penulisan serta catatan yang diketik pengurus. Pemeriksaan akun, klub, role, konfigurasi dan anggaran dilakukan server. Ada satu permintaan ke penyedia pilihan, tanpa percobaan ulang atau pengalihan penyedia otomatis. Waktu habis dan kesalahan penyedia tetap memakai satu jatah untuk membatasi biaya. Properti internal GB_STUDIO_USAGE menyimpan tanggal, penanda akun yang di-hash, dan ID permintaan untuk kuota harian. Biarkan properti ini dikelola sistem. Nama klub, daftar anggota, kas, teks catatan, dan hasil generasi tidak dicatat di sana. Setiap provider tambahan membutuhkan adaptor dan pengujian kontrak sebelum tersedia pada pilihan server.

Rujukan resmi: [Gemini](https://ai.google.dev/api/generate-content), [DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion), [Claude](https://platform.claude.com/docs/en/api/messages/create).
