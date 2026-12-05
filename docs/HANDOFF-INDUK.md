# GASBOLA — HANDOFF INDUK LINTAS SESI

Checkpoint: 4 Desember 2026 WIB. Dokumen operasional hidup, bukan masterplan produk baru.
Pemilik produk: Founder Linggau AI Studio. Pelaksana: AI pengembang/auditor yang memiliki akses terotorisasi.
Status: MIGRATION IN PROGRESS — formal pilot ditunda sampai gate kesiapan; aplikasi lama masih merupakan pilot legacy, bukan rilis komersial.

## 0. Protokol pembukaan dan penutupan sesi (WAJIB)

Ketika sesi baru dimulai, baca dokumen ini, lalu verifikasi sumber aktual. Jangan memulai proyek ulang atau meminta founder menjelaskan visi dari nol. Jangan menyamakan checkpoint tertulis dengan kondisi terkini.

1. Baca PR #91 dan cek head/base/main terbaru. Jika PR sudah merged, baca file ini dari main. Jika branch berubah, telusuri PR penerus dan STATUS.md. Jangan membuka branch duplikat karena chat berganti.
2. Baca PRODUCT-MASTERPLAN.md dan STATUS.md pada ref pengembangan aktif. Baca riwayat migrasi SQL dan tes, serta sumber domain lama yang berkaitan dengan pekerjaan berikutnya.
3. Verifikasi konektor Supabase menunjuk tepat ke project ref vtguqdxzexxztocspakr, organisasi GASBOLA. Jika berbeda, hentikan perubahan. Cek health, migration history, tabel, RLS, dan drift dengan file GitHub. Jangan menerapkan ulang migrasi yang sudah tercatat.
4. Verifikasi CI terhadap SHA aktual, bukan sekadar workflow lama. Bedakan hasil SQL sintetis, mock, CI, deployment, runtime nyata, dan UAT.
5. Lanjutkan satu vertical slice dari prioritas terbaru. Seluruh action/field lama harus dipetakan: implementasikan, adaptasikan atau tandai gap secara eksplisit; jangan menghilangkan histori maupun kebutuhan.
6. Sebelum setiap perubahan DB, siapkan SQL dan tes; cek target. Setelah apply, verifikasi langsung, simpan SQL dengan versi migration history persis, simpan regression test dan hasilnya, lalu perbarui STATUS.md dan bagian checkpoint handoff ini. Jangan biarkan perubahan hanya tersimpan dalam percakapan. Jangan tunggu akhir sesi untuk checkpoint.
7. Jika pekerjaan terhenti di tengah operasi, pada sesi berikutnya periksa apakah SQL/commit benar-benar terjadi sebelum retry. Jangan menebak atau membuat salinan baru.
8. Laporan founder harus menyebut manfaat nyata, apa yang diuji, lokasi fitur, apakah live, gap, dan tindakan manual jika diperlukan. Satu langkah per balasan untuk tindakan founder. Tidak ada janji kerja di belakang layar.

Sumber kebenaran: PRODUCT-MASTERPLAN.md (arah produk); STATUS.md (log kemajuan dan bukti); migration history Supabase + file SQL (skema aktual); kode/tes/runtime (implementasi). Handoff ini adalah indeks, kontrak kelanjutan dan checkpoint ringkas. Catatan lama yang konflik dengan keputusan terbaru adalah historis. Jangan menyalin seluruh dokumen menjadi masterplan baru.

## 1. Tujuan produk dan aturan founder

GASBOLA adalah workspace untuk membangun, mengelola, berkarya, memonetisasi dan mengembangkan klub sepak bola, futsal dan mini soccer, bukan aplikasi pencatat skor. BUILD · MANAGE · CREATE · MONETIZE · GROW.

- BUILD: identitas, logo/crest, jersey/brand kit, struktur, rekrutmen, undangan, pemain tanpa akun, roster, profil, pengaturan dan publikasi.
- MANAGE: agenda, latihan, mabar, sparring, RSVP, antrean, tamu, season, kompetisi, skuad, formasi, matchday, timer, skor, gol/assist/save/own goal, koreksi, histori, statistik, iuran, kas, arsip. Jangan hilangkan statistik historis saat pemain pensiun atau data dikoreksi.
- CREATE: editor manual dan AI kontekstual; foto/logo/jersey, poster matchday/lineup/score, player card, buletin, sponsor, konten sosial, proposal, dokumen, media. Input → editor → preview/revisi → simpan/version → ekspor/publikasi berizin → reuse. Jangan buat menu placeholder sebagai bukti produk jadi.
- MONETIZE: Open Mabar, membership, merchandise, sponsor, akademi, venue, event, liga/turnamen/ticketing sesuai kebutuhan. Penawaran → publikasi → pendaftaran/order → invoice → pembayaran terverifikasi → fulfillment → rekonsiliasi/refund → laporan. Pisahkan tagihan dari pendapatan dan keuntungan.
- GROW: analitik, reputasi, komunitas, pertumbuhan anggota, publikasi, kemitraan, rekomendasi dan evaluasi bisnis.
- SUPER ADMIN: role, klub, CMS, aset, fitur, moderasi, provider, AI skill & lock prompt, pricing/credits, budget/quota, audit, monitoring, recovery dan integrasi.

Fitur manual dasar gratis dalam batas nyata. AI/premium opsional dan transparan. Pendapatan platform terpisah dari kas klub, ledger kredit, tagihan dan pembayaran. DANA Bisnis referral adalah fokus bisnis yang diusulkan founder; mekanisme/ketentuan/atribusi resmi perlu verifikasi. Jangan mengasumsikan integrasi aktif. Provider AI dapat berganti menurut capability (Gemini, DeepSeek, Claude, lainnya). API key hanya backend, tidak masuk browser/repo/log. Tidak ada biaya berbayar tanpa persetujuan eksplisit.

UX Clean · Human · Alive; inspirasi konfigurasi PES 2021/football manager, navigasi desktop Odoo, kemudahan Canva dan benchmark operasional Mabolin. Mobile-first, tablet/desktop responsif, light dan soft-black, bahasa Indonesia sederhana, kontrol ringkas, tidak banyak card/modal/scroll, akses owner reguler setara fungsi demo sesuai haknya. Dashboard harus menjadi ruang kebanggaan dan aksi yang nyata. Diki = klien awal; Tentang Malam = akun klub reguler, Cuan Hoki = demo. Jangan impersonasi, akses data atau melakukan transaksi tanpa izin. Demo harus terisolasi dan tidak memicu biaya.

## 2. Keputusan arsitektur (disetujui founder 4 Desember 2026)

Migrasikan sebelum formal pilot, bukan setelah ekspansi. Pertahankan repository, kode domain, aset dan UI yang masih valid; tidak otomatis menulis ulang framework. Gunakan PostgreSQL relasional sebagai satu sumber transaksi, Supabase Auth + Google, Storage privat, RLS/RBAC, RPC/Edge Functions, Realtime jika diperlukan. Hosting final belum dipilih/provisioned: evaluasi Cloudflare Pages Free dan Vercel Pro berdasarkan ketentuan komersial, biaya, kompatibilitas. Vercel Hobby/GitHub Pages bukan asumsi hosting komersial bebas batas. Jangan mengaktifkan paket berbayar. Akun Gmail khusus GASBOLA telah dibuat oleh founder; jangan mengasumsikan semua konektor lain sudah pindah. GitHub existing terhubung di dashboard Supabase menurut screenshot; konfigurasi auto-deploy, project linking dan secret belum diaudit.

GAS/Sheets lama tetap sumber migrasi dan rollback selama transisi; bukan target backend permanen. Tidak boleh ada dua database authoritative menerima transaksi independen. Jangan ubah GAS, data legacy, akses pengguna, production frontend, billing, atau hapus branch/database tanpa gate dan persetujuan yang berlaku. Proyek Supabase yang sempat dibuat pada organisasi bakso len (ref anbcqlahpegqftvpqbzr) DITINGGALKAN; jangan akses, pakai atau hapus. POS Bakso Len juga di luar scope.

## 3. Locator dan bukti

- Repo: https://github.com/cuan74468-ux/gasbola
- PR aktif: https://github.com/cuan74468-ux/gasbola/pull/91
- Branch aktif: migration/supabase-foundation
- Main baseline: 85952a4a5c918cfcd081f2ba16a937bdb022def7 (PR90 merged; CI https://github.com/cuan74468-ux/gasbola/actions/runs/47330034301 ; Pages https://github.com/cuan74468-ux/gasbola/actions/runs/47330032594).
- Legacy live: https://cuan74468-ux.github.io/gasbola/ ; workspace /app.html ; auth /auth.html. GAS v1.9.35 terakhir dilaporkan via screenshot owner; runtime, flags dan akun nyata perlu dicek ulang. Jangan masukkan endpoint rahasia, password, service key, token, data pengguna atau snapshot ke repo.
- Supabase authoritative TARGET (bukan sumber data live saat ini): https://supabase.com/dashboard/project/vtguqdxzexxztocspakr ; ref vtguqdxzexxztocspakr ; organization GASBOLA bjrgodylnykhrvhbiwnk ; Free; Singapore ap-southeast-1; PostgreSQL 17.12.
- Dokumen: docs/PRODUCT-MASTERPLAN.md, docs/STATUS.md, docs/CLUB-OPERATIONS-GAP-REGISTER.md, docs/P0-CLUB-STORAGE-DECISION.md (historical prototype), docs/HANDOFF-INDUK.md (ini).
- Domain existing: pilot/domain.js, pilot/integrity.js, gas/pilot/Pilot.gs, assets/v043b/pilot.js, app.html. Telusuri modul olahraga/AI/business lain dari dependensi aktual, jangan mengandalkan nama file.
- SQL: supabase/migrations/ ; regression: supabase/tests/attendance_transaction.sql ; preflight: tools/migration-preflight.cjs dan tests/migration-preflight.test.cjs (inventaris/core integrity saja, bukan importer).
- Drive dokumen/data legacy perlu ditemukan dan dicocokkan dengan active spreadsheet/GAS; ID sumber authoritative belum diverifikasi pada sesi handoff. Jangan membuat salinan. Laporan Claude tahap 1–2 tersedia sebagai laporan owner dalam sesi sebelumnya; audit dari ZIP saja, bukan runtime.

## 4. Checkpoint terverifikasi saat handoff

Readback Supabase: ACTIVE_HEALTHY, 21 tabel aplikasi (17 public, 4 gasbola_private), semua RLS aktif, semua 21 tabel 0 rows menurut list_tables. Lima migration history:
- 20261204125906 gasbola_identity_tenant_roster_foundation
- 20261204125944 gasbola_harden_auto_rls_function
- 20261204130304 gasbola_sporting_operations_foundation
- 20261204130350 gasbola_sporting_fk_indexes
- 20261204131050 gasbola_attendance_transaction

PR91 draft/open/unmerged. Baseline kode sebelum commit dokumentasi handoff: 1a6f5eba999510e4e9791b0fbe5b2f0369245856. CI pull_request 47341468565 dan push 47341458120 SUCCESS untuk SHA itu. Commit handoff baru adalah perubahan dokumentasi saja; cek head dan CI terkini melalui PR. Tidak ada cutover.

Tabel identitas: profiles, clubs, club_memberships, club_players. Pemetaan legacy/migration: legacy_identity_map, migration_batches (privat). Olahraga: club_seasons, club_agendas, season_entries, agenda_attendance, agenda_guests, club_competitions, competition_teams, competition_participants, match_fixtures, fixture_participants, match_events, formation_drafts, external_match_results. Transaksi absensi: attendance_requests dan attendance_history (privat).

RPC public.set_agenda_attendance(club,agenda,player,status,expected_revision,request,reason) merupakan SECURITY INVOKER wrapper ke private function yang melakukan pemeriksaan actor/role/status, penguncian row agenda, kapasitas/kuota GK, antrean, idempotency, audit dan stale check. expected_revision=-1 untuk record baru. Request UUID yang sama hanya untuk payload identik; setelah replay ambil state terkini. Perubahan pemain lain perlu role OWNER/MATCH_ADMIN dan alasan. Tanggal agenda memakai Asia/Jakarta sesuai pilot lama; perlu timezone per agenda/klub bila ekspansi nasional.

Bukti: SQL sintetis di Supabase lulus untuk isolasi klub, FK lintas klub, blokir direct client write, RSVP self/admin, member tidak boleh mengubah pemain lain, kuota, promosi antrean, replay, konflik payload, stale, closed agenda, histori. Semua data uji rollback. Security Advisor terakhir 0 WARN dan 4 INFO untuk tabel privat tanpa policy (deny-all disengaja); bukan audit keamanan penuh. Pengujian konkurensi multi-session, Google OAuth, Data API lewat browser, frontend dan UAT nyata belum dilakukan. Jangan mengklaim fitur live.

### Checkpoint terbaru — agenda close/reopen (4 Desember 2026 WIB)
- Target vtguqdxzexxztocspakr terverifikasi ACTIVE_HEALTHY. 21 tabel RLS aktif, 0 data aplikasi, **6 migrasi**. Migrasi keenam: 20261204134931 gasbola_agenda_close_reopen, commit c7b6a9e0ab4ba3c7751477d6b9138ac77bd924b1. CI handoff sebelumnya 47344587703 SUCCESS pada 809aedb6; CI head terbaru perlu dicek.
- RPC public.set_agenda_state(club,agenda,action,expected_revision,request,reason): CLOSE/REOPEN untuk OWNER/MATCH_ADMIN klub approved; shared agenda lock, revisi, receipt idempotent dan promosi antrean ketika reopen. SQL regression langsung PASS (agenda_close_reopen.sql, commit 472161719ccd6a0e0ba01851d2cd8ffafd476427), regression absensi lama PASS; 0 data aplikasi setelah rollback, advisor 0 WARN/4 INFO. Bukan integrasi frontend atau UAT. Tes concurrency multi-session dan skenario competition/external result lock masih terbuka.
- Langkah berikutnya: day.create/edit dan mapping seluruh field, guest lifecycle, cancel/archive/restore, roster retirement dan competition lock dengan kontrak locking yang sama. Jangan mengulang close/reopen atau enam migrasi. Prioritas produk lainnya tetap berlaku. Tidak ada perubahan legacy, cutover atau biaya.

### Checkpoint terbaru — core agenda create/edit (4 Desember 2026 WIB)
- 8 migrasi tercatat. Tambahan 20261204135506 gasbola_agenda_core_save dan 20261204135542 gasbola_agenda_save_variable_fix tersimpan di supabase/migrations. Koreksi variabel venue setelah tes runtime pertama gagal; tes akhir PASS. CI checkpoint sebelumnya 47347759805 SUCCESS pada 92ae8bda. Main unchanged, PR91 draft.
- public.save_club_agenda: create/edit core, UUID stabil, expected revision -1 untuk create, role approved OWNER/MATCH_ADMIN, lock agenda sama dengan RSVP, fee IDR sebagai konfigurasi (bukan pembayaran), tanggal/venue/jenis/lawan/format 5–11, kapasitas gabungan roster+tamu, kuota GK, antrean, idempotency dan receipt. Tes agenda_core_save.sql PASS; attendance dan close/reopen regression PASS. Data sintetis rollback; 0 WARN/4 INFO. L3, bukan frontend live.
- Belum full parity: default klub, pending creator, plan/preparation dan draft cleanup, guest config/lifecycle, cancel/archive/restore, roster retirement, season/competition/matchday, concurrency multi-session dan fixture-lock test. Lanjut plan/preparation dahulu, kemudian guest lifecycle. Jangan ulang 8 migrasi. Semua mandat produk dan gate cutover tetap berlaku.
 
### Checkpoint terbaru — internal agenda plan/preparation (4 Desember 2026 WIB)
- 9 migrasi tercatat; tambahan 20261204135912 gasbola_agenda_plan_preparation (commit 7fae5ad9) tersimpan. public.save_club_agenda_plan untuk agenda INTERNAL_MATCH existing, role approved owner/match admin, revisi, receipt, lock agenda. Format official/custom, jumlah tim/durasi/laga/legs, label & warna skuad, pemain per tim 5–11; trigger cegah perubahan jadwal/kapasitas yang membuat plan invalid. Draf taktik tidak dihapus diam-diam; perubahan incompatible ditolak sampai rekonsiliasi eksplisit. Core create dan save plan masih dua RPC; fixture/team assignment belum dibuat.
- agenda_plan_preparation.sql (8626b31d) PASS termasuk lock kompetisi, draf terjaga, invalid plan, midnight, akses, replay; 3 suite SQL sebelumnya PASS ulang. Data sintetis rollback, advisor 0 WARN/4 INFO. L3, bukan live. CI fd515b9 47348801187 masih in progress saat diperiksa.
- Berikutnya guest configure/apply/review/withdraw/remove, lalu cancel/archive/restore, roster retirement, season, competition/matchday, draft workflow. Jangan ulang 9 migrasi. Gate keamanan, concurrency, identitas, legacy, UX, AI/Business Center dan cutover tetap terbuka.
 
### Checkpoint terbaru — Open Mabar guest lifecycle (4 Desember 2026 WIB)
- 10 migrasi; 20261204140334_gasbola_open_mabar_guest_lifecycle (7a8a3f2e) tersimpan. RPC public.manage_club_agenda_guest CONFIGURE/APPLY/APPROVE/REJECT/WITHDRAW/REMOVE; existing profile, guest nonmember, stable guest ID/revision, same agenda lock, receipt, kapasitas/kuota GK gabungan, antrean otomatis, offer tutup/buka. Harga hanya label, bukan pembayaran. Test open_mabar_guest_lifecycle.sql (3775a7b9) PASS, empat suite sebelumnya PASS ulang; data uji rollback, advisor 0 WARN/4 INFO. CI 47349477556 pada 8633c998 SUCCESS.
- L3 saja. Belum integrasi Auth/profile/frontend/discovery, guest audit history khusus, concurrency independen, membership approval yang mencegah overlap saat race, payment, data import, live UAT. Berikutnya cancel/archive/restore dengan alasan dan pembatalan tamu, roster dan identity overlap, season/competition/matchday. Jangan ulang 10 migrasi. Main/legacy tidak diubah, PR91 draft.
 
### Checkpoint terbaru — agenda retirement & guest audit (4 Desember 2026 WIB)
- 11 migrasi, 22 tabel semua RLS. 20261204141100_gasbola_agenda_retirement_guest_audit (fc5bd8ce) tersimpan. public.set_agenda_state mendukung CANCEL/ARCHIVE/RESTORE, alasan privat di receipt, restore tetap CANCELLED, no physical deletion. Tamu pending/approved dibatalkan dan histori status/revisi tercatat di private guest_status_history; absensi lama tetap utuh, tidak ada promosi antrean saat pembatalan. Lock kompetisi/hasil/fixture. Guest lifecycle juga audit tiap perubahan.
- agenda_retirement_guest_audit.sql (46e4f766) PASS; guest suite audit d802d657 PASS; 4 suite sebelumnya PASS ulang. Data sintetis rollback; 0 WARN/5 INFO deny-all private. CI f36a2b12 run 47350211696 SUCCESS. L3 saja.
- Berikutnya roster add/rename/retire dan membership-guest overlap under compatible locks, season/competition/matchday, draft workflow. Authorized audit read UI, import mapping, cancellation refund/notification dan projection filtering, concurrency, Auth/frontend, UAT dan cutover belum selesai. Jangan ulang 11 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — manual roster transactions (4 Desember 2026 WIB)
- 13 migrasi, 22 tabel semua RLS; 20261204141502 gasbola_manual_roster_transactions (93b500ae) dan 20261204141545 gasbola_roster_season_revision_precision (9022e6b2) tersimpan. public.manage_club_manual_roster ADD/RENAME/IDENTITY/RETIRE/REACTIVATE: stable UUID/nomor, nama sama boleh, jersey aktif unik, kapasitas 100 default, optional add+RSVP atomik, retire tanpa hapus histori, antrean promosi, season unlocked WITHDRAWN, reaktivasi tidak menghidupkan RSVP lama. Exclusive club lock sebelum lock lain; future membership/season/competition wajib konsisten.
- manual_roster_transactions.sql (3da44dbb) PASS; 6 suite sebelumnya PASS ulang; data sintetis rollback, 0 WARN/5 INFO, CI dd867d5c run 47351503872 SUCCESS. L3. Guard fixture/closed RSVP dan capacity belum diuji khusus; multi-session concurrency belum.
- Berikutnya membership review/identity & guest overlap, season transaction termasuk add+season atomik, competition/matchday/draft, frontend/Auth/import/UAT. Jangan ulang 13 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — membership application & linked identity (4 Desember 2026 WIB)
- 14 migrasi, 22 tabel semua RLS. 20261204142045 gasbola_membership_application_identity (856064d2) tersimpan. public.manage_club_membership CONFIGURE/JOIN/APPROVE/REJECT/WITHDRAW/IDENTITY, admission OPEN/CLOSED default CLOSED, own existing profile, pending membership+linked player atomik, stable ID saat reapply, review role owner/match admin, self/owner identity, guest overlap ditolak (pending/approved future), exclusive club lock konsisten, reviewer list scoped dan pending self read. Percobaan migrasi awal ditolak karena reserved word position, output player_position diperbaiki.
- membership_application_identity.sql (de68bb2d) PASS, 7 suite sebelumnya PASS ulang, rollback data sintetis, 0 WARN/5 INFO, CI 47345deb run 47352261456 SUCCESS. L3.
- Berikutnya active member retire/reactivate dan rekonsiliasi partisipasi, invite code, profile/auth, role review, onboarding, manual-to-account linking, season/competition/matchday. Concurrency independen, frontend, import/UAT/cutover belum selesai. Jangan ulang 14 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — active member lifecycle (4 Desember 2026 WIB)
- 15 migrasi, 22 tabel semua RLS. 20261204142422 gasbola_active_member_lifecycle (cadb13f2) tersimpan. Helper retirement privat bersama manual/registered, RETIRE/REACTIVATE owner-only, protect owner/self, revoke elevated role to MEMBER, preserve stable player identity and past history, future RSVP/queue/season reconciliation, guest/capacity/jersey guards, reactivation tidak menghidupkan peran/RSVP lama.
- active_member_lifecycle.sql (15dcd759) PASS; 8 suite sebelumnya PASS ulang; rollback data sintetis, 0 WARN/5 INFO, CI c3623cc run 47353209999 masih in progress saat diperiksa. L3.
- Berikutnya season create/edit/admission/enroll/withdraw & add+season atomik, competition/matchday/draft. Pending role request cancellation (saat modul role dibuat), fixture retirement test, invite/profile/Auth/onboarding, discovery, account linking, concurrency, frontend/import/UAT/cutover masih open. Jangan ulang 15 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — season core & enrollment (4 Desember 2026 WIB)
- 17 migrasi, 22 tabel semua RLS. 20261204142738 gasbola_season_core_enrollment (dd5d746e), 20261204142826 gasbola_atomic_manual_season_enrollment (61321b8a) tersimpan. public.save_club_season create/edit, admission window, quota 2–100/GK, satu season open per club, revision/receipt, lock competition; public.manage_club_season_entry JOIN/LEAVE self, ADD admin; withdrawn retained, monotonic order, rejoin; public.add_manual_player_to_club_season atomik dengan rollback. Exclusive club lock.
- season_core_enrollment.sql (482a303b) PASS termasuk atomic add/rollback dan GK/window; 9 suite sebelumnya PASS ulang, data sintetis rollback, 0 WARN/5 INFO, CI e71ce8f run 47353864055 SUCCESS. L3.
- Next absence/replacement/restore, cancel/archive/unarchive, season plan/preparation/draft, close/reopen semantics, then competition/matchday. Full entry audit projection, concurrency, invite/profile/Auth/onboarding, frontend/import/UAT/cutover masih open. Jangan ulang 17 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — season lifecycle & replacement (4 Desember 2026 WIB)
- 18 migrasi, 22 tabel semua RLS; 20261204143116 gasbola_season_lifecycle_replacement (81f3621e) tersimpan. public.set_club_season_state CLOSE/REOPEN/CANCEL/ARCHIVE/UNARCHIVE; completed competition archive only all fixtures finished, no delete, unarchive clears cancellation per legacy but closed registration. public.manage_club_season_absence ABSENCE/REPLACE/RESTORE: immediate/delayed atomic replacement, capacity/GK validation, original row retained as REPLACED with scoped FK, restore only unreplaced ABSENT, private receipts.
- season_lifecycle_replacement.sql (0d9521e4) PASS, 10 suite sebelumnya PASS ulang, data sintetis rollback, 0 WARN/5 INFO. CI 55df0250 run 47354566029 masih in progress saat diperiksa. L3.
- Berikutnya season league plan/preparation/draft, competition generation/fixtures/matchday. Season audit projection, replacement chain/import mapping, concurrency, Auth/onboarding, frontend/import/UAT/cutover masih open. Jangan ulang 18 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — season league planning & squad preparation (4 Desember 2026 WIB)
- 19 migrasi, 22 tabel semua RLS; 20261204143557 gasbola_season_league_plan (c469c5c3) tersimpan. public.save_club_season_plan official/custom, 2–8 tim, 5–180 menit, 1–120 laga, 1–31 tanggal unik, legacy allocation, midnight/period/capacity guards, normalized venue/day order, anonymous squad labels/colors dan 5–11 pemain per tim. Trigger core edit invariant, revision/receipt/exclusive club lock, draft/competition guards. Initial SQL rejection corrected before successful migration.
- season_league_plan.sql (7a715121) PASS, 11 suite sebelumnya PASS ulang; synthetic rollback, 0 WARN/5 INFO, CI de81d35f run 47355183773 SUCCESS. L3.
- Berikutnya shared formation draft save/clear/reconciliation agenda+season, actual team assignment, competition generation/fixture scheduling & matchday/statistics. Belum fixture generation, core create+plan atomik, cross-club specific plan test, concurrency, Auth/onboarding, frontend/import/UAT/cutover. Jangan ulang 19 migrasi. PR91 draft, main/legacy tetap.
 
### Checkpoint terbaru — tactical formation drafts (4 Desember 2026 WIB)
- 20 migrasi, 22 tabel semua RLS; 20261204144008 gasbola_formation_draft_transactions (ce9f91bd) tersimpan. public.manage_club_formation_draft SAVE/CLEAR agenda atau season, owner/match admin, exclusive club lock, parent revision/receipt, exact point count and integer 5–95, slot valid. Clear explicit with reason, prior draft retained in private receipt, allows plan reconciliation. Existing read RLS, cross-club denial tested. No official player assignment yet.
- formation_draft_transactions.sql (1d304058) PASS, 12 suite sebelumnya PASS ulang, data sintetis rollback, 0 WARN/5 INFO, CI e2e29c05 run 47355952069 SUCCESS. L3.
- Berikutnya competition generation from eligible roster/guest/season entries, actual team assignment, fixture participants and schedule collision validation under same exclusive club lock, matchday/statistics. UI/template editor, audit restore, pending club setup, concurrency, Auth/onboarding, import/UAT/cutover masih open. Jangan ulang 20 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — squad assignment & competition generation (4 Desember 2026 WIB)
- 22 migrasi, 22 tabel semua RLS; 20261204144436 gasbola_competition_generation (cc3f2775), 20261204144525 gasbola_competition_timezone_precedence (f10708fe) tersimpan. public.generate_club_competition from saved source plan, exclusive club lock, revision/receipt, one comp/source, eligible roster/season/approved guests, seeded GK-first distribution, squad/participant/formation snapshots, round robin/custom schedule, interval collision guard, fixture participants, clock initial state, source close & pending guest audit. Initial runtime timezone error corrected.
- competition_generation.sql (6497583f) PASS 3-team 2-leg league and 2-team agenda 10 players, rollback collision, eligibility, formation, guest audit; 13 prior suites PASS ulang, synthetic rollback, 0 WARN/5 INFO, CI ae304c59 run 47356739846 SUCCESS. L3.
- Next Matchday clock/events/correction/score/finalization, fixture substitution, standings/statistics, external match results. Ad hoc plan first, no interactive shuffle/assignment yet, formation target not strict roster limit, custom and format boundary/cross-club specific/concurrency tests pending, Auth/frontend/import/UAT/cutover open. Jangan ulang 22 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — matchday clock & official events (4 Desember 2026 WIB)
- 24 migrasi, 22 tabel semua RLS; 20261204144848 gasbola_matchday_clock_events (4ceec69b), 20261204144937 gasbola_matchday_clock_lock_precision (f45c9170) tersimpan. public.manage_club_matchday START/PAUSE/RESET/ADD/EDIT/VOID; server deadline after lock, fixture revision/idempotent receipt, GOAL/OWN_GOAL/SAVE, same-team assist, derived score, reason + prior-event audit, void retained; finished/archived/cancelled lock. No independent assist entry. Clock and events can be managed while scheduled, no live UI yet.
- matchday_clock_events.sql (b14e4cb6) PASS, 14 prior suites PASS ulang, synthetic rollback, 0 WARN/5 INFO, CI 5a081f7a run 47357668544 in progress saat diperiksa. L3.
- Next finish/reopen validated played, MOTM/clean sheet/career flags, fixture substitution/undo, session MOTM, standings/statistics and external results. Concurrent clock tests, cross-device/Realtime, legacy ledger import reconciliation, Auth/frontend/UAT/cutover masih open. Jangan ulang 24 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — official match finalization (4 Desember 2026 WIB)
- 25 migrasi, 22 tabel semua RLS; 20261204145234 gasbola_match_finalization (80fe3df7) tersimpan. public.finalize_club_match FINISH/REOPEN; actual played both teams, event/assist/MOTM validation, GK clean sheet per team, explicit career flags, derived score, stop clock, finalized timestamp, owner-only reopen reason and prior private snapshot; event ledger retained, awards reset. No direct writes.
- match_finalization.sql (3df9b48a) PASS, 15 prior suites PASS ulang, synthetic rollback, 0 WARN/5 INFO. Initial test ambiguity fixed. CI 98910c71 run 47358355499 in progress saat diperiksa. L3.
- Next standings and player career projection from FINISHED fixtures, substitution/undo, session MOTM invalidation on reopen, external results. Club career defaults RPC/import, archived guard specific test, concurrency, Auth/frontend/import/UAT/cutover masih open. Jangan ulang 25 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — official standings & internal player statistics (4 Desember 2026 WIB)
- 26 migrasi, 22 tabel semua RLS; 20261204145631 gasbola_official_standings_player_statistics (6552045b) tersimpan. public.club_competition_standings FINISHED-only 3/1/0 points/GD/GF/name; public.club_player_statistics scoped/paginated, played FINISHED and nonvoid events, wins/draws/losses/goals/assists/saves/own goals/CS/MOTM, stable player career across competitions honoring flags, guest competition only. SECURITY INVOKER with approved club member authorization/RLS; reopen automatically excludes until refinalization.
- official_standings_player_statistics.sql (20c608e7) PASS including two competitions, career flags, draw, void, reopen/refinalize, cross-club denial; 16 earlier suites PASS ulang, synthetic rollback, 0 WARN/5 INFO. CI 92f04219 run 47359012107 masih in progress. L3.
- Next fixture replacement/undo, session MOTM/reopen invalidation, external results, career defaults, scale/concurrency, frontend/Auth/import/UAT/cutover. Guest-specific aggregation test, historical name selection, period/alternate leaderboard filters still pending. Jangan ulang 26 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — fixture replacement & session MOTM (4 Desember 2026 WIB)
- 28 migrasi, 24 tabel semua RLS; 20261204150045 gasbola_fixture_replacement (400a5845), 20261204150151 gasbola_session_motm (384d28db) tersimpan. Replacement/undo pre-match season-only, base squad unchanged, fixture eligibility and stable identity, GK parity, historical activity lock, prior audit, same-team reserve reuse only. Session award requires every fixture on date FINISHED and played recipient; correction reason; reopen invalidates and audits prior award. Session awards separate from fixture MOTM.
- fixture_replacement.sql (c07ea63e), session_motm.sql (ffa2475e) PASS, 17 earlier suites PASS ulang (19 total), synthetic rollback, 0 WARN/5 INFO, CI 399b3b51 run 47359671621 SUCCESS. L3.
- Next External Match Engine & career scope/defaults, competition manual roster/team editing and fixture reschedule/add/remove/swap (award invalidation for dates). Opposite-team reserve reuse, live substitution, session aggregation/extra role tests, concurrency, Auth/frontend/import/UAT/cutover pending. Jangan ulang 28 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — external results & combined career statistics (4 Desember 2026 WIB)
- 30 migrasi, 25 tabel semua RLS; 20261204150537 gasbola_external_match_results (f8766a2a), 20261204150632 gasbola_external_career_statistics (b55547d9) tersimpan. public.record_club_external_match eligible PRESENT/APPROVED guests and prior snapshot, validated score/player facts/awards, owner correction reason + private previous snapshot, revision/receipt, source closure and pending guest audit. Career projection combines internal/external stable player IDs honoring flags, competition scope unaffected.
- external_match_results.sql (ca040da1) PASS including mixed career and correction reconciliation; 19 prior suites PASS ulang (20 total), synthetic rollback, 0 WARN/5 INFO, CI 62fd787a run 47360651574 SUCCESS. L3.
- Next club career defaults/preserve flags on omitted correction, competition roster/team editor and fixture reschedule/add/remove/swap with collision/session award invalidation. External results are aggregate reported scores not live event timeline; guest career linkage, restore removed historical snapshot, additional guard/concurrency/scale tests, Auth/frontend/import/UAT/cutover pending. Jangan ulang 30 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — career defaults & competition team editor (5 Desember 2026 WIB)
- 32 migrasi, 25 tabel semua RLS; 20261204224533 gasbola_club_career_defaults (3b137a9a), 20261204224630 gasbola_competition_team_editor (ba4cfc3f) tersimpan. Owner sets defaults with revision/receipt; initial match inherits, corrections/refinalization preserve flags when omitted (internal prior finish receipt required), explicit pair overrides. Existing official results unchanged.
- Competition IDENTITY/ROSTER before match activity, exact team/pool set, stable participants, changed-team formation reset, fixture eligibility/revision rebuild, prior snapshot audit. No active replacements during roster edit. Manual slot order/new formation not persisted by this RPC.
- club_career_defaults.sql (4588731b), competition_team_editor.sql (78441caf) PASS; 20 earlier suites PASS ulang (22 total), synthetic rollback, 0 WARN/5 INFO, CI 5d3a5cee run 47361548448 SUCCESS. L3.
- Next schedule editor reschedule/swap/custom add/remove, date/interval checks and old+new session award invalidation. Pending imported historical flags, pending owner/cross-club extra tests, concurrency, remaining identity, finance, creative, grow, frontend/import/UAT/cutover. Jangan ulang 32 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — fixture schedule editor & CI calendar stabilization (5 Desember 2026 WIB)
- 33 migrasi, 25 tabel semua RLS; 20261204225155 gasbola_fixture_schedule_editor (2592ee3a) tersimpan. RESCHEDULE/SWAP/custom ADD/REMOVE, same-club interval/date/midnight guards, source period/day, monotonic fixture number, unused fixture removal with prior snapshot/receipt, old/new session award invalidation, no official count change, activity/history lock. Source plan snapshot; read actual fixture schedule.
- fixture_schedule_editor.sql (862a24e9) PASS, 22 prior suites PASS ulang (23 total), synthetic rollback, 0 WARN/5 INFO. CI 18d1d5ac run 47441492928 FAILED at legacy browser reservePanel SECOND|F2 timeout, likely hardcoded 4 Dec date elapsed in WIB. Five fixed-date browser tests stabilized with page.clock.setFixedTime before navigation (6608519c through 9b28b045); CI repair not yet verified. No runtime logic change.
- Next check CI, remaining sporting gaps incl session award stats/formation/sparring, then identity/Auth and BUILD onboarding, finance, creative, grow, frontend/import/UAT/cutover. Concurrency/scale, notification and venue cross-club checks pending. Jangan ulang 33 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — identity & club onboarding (5 Desember 2026 WIB)
- 34 migrasi, 27 tabel semua RLS; 20261204225858 gasbola_profile_club_onboarding (7df6a671) tersimpan. Self profile revision/username/identity receipt; pending club + owner + linked player atomik, one owned club, closed admission; active private platform-admin review with reason/revision, no self-review, synchronized statuses. No real admin provisioned; approval required for bootstrap.
- profile_club_onboarding.sql (20991eeb) PASS including newly approved owner creating agenda, 23 prior suites PASS ulang (24 total), synthetic rollback, 0 WARN/7 INFO. CI e0dac01d run 47442407820 SUCCESS (calendar repair verified).
- Next admin review queue, club profile/discovery/invitations/role governance and actual authenticated staging integration. Private setup parity, manual account link, remaining sport gaps, concurrency, Auth/Storage, finance/creative/grow, frontend/import/UAT/cutover pending. Jangan ulang 34 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — club identity, review queue & discovery (5 Desember 2026 WIB)
- 35 migrasi, 27 tabel semua RLS; 20261204230624 gasbola_club_identity_discovery_review_queue (aae8f063) tersimpan. Pending admin queue only active allowlist, own application projection, authenticated opt-in approved club discovery, owner EDIT/WITHDRAW with revision/receipt, capacity guard and synchronized rejection. No new tables or direct grants, showcase default false; anonymous directory remains disabled.
- club_identity_discovery_review_queue.sql (80af8995) PASS, 24 prior suites PASS ulang (25 total), synthetic rollback, 0 WARN/7 INFO, CI 10c92e89 run 47443243245 SUCCESS. L3.
- Next secure invite-only admission/code rotation, role request/review and real authenticated staging integration. Queue audit reason UI, manual account linking, pending private setup, Auth/Storage, remaining sport/finance/creative/grow/frontend/import/UAT/cutover open. Jangan ulang 35 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — secure invitations & role governance (5 Desember 2026 WIB)
- 37 migrasi, 29 tabel semua RLS; 20261204232801 gasbola_secure_club_invites (0bfd130e), 20261204232858 gasbola_role_governance (4071577c) tersimpan. Secure owner rotation 32 hex token one-time reveal, digest only, CLOSED revoke, INVITE join via shared membership core (PENDING approval), legacy 12-char code must rotate/reissue. Replay metadata no code.
- Owner role REQUEST/CANCEL, platform admin REVIEW, nonowner roles only, one pending request, current eligibility check, reason/revision/receipt, owner/admin queue, auto-cancel on retirement. Actual admin remains unprovisioned.
- secure_club_invites.sql (79cf8851), role_governance.sql (584fae70) PASS; 25 earlier suites PASS ulang (27 total), synthetic rollback, 0 WARN/9 INFO, CI d593db38 run 47444280003 SUCCESS. L3.
- Next actual authenticated staging integration, manual account linking, Storage, remaining sporting/finance/creative/grow/frontend/import/UAT/cutover. Invite expiry/rate-limit, additional role negative tests, independent concurrency pending. Jangan ulang 37 migrasi. PR91 draft, main/legacy tetap.

### Checkpoint terbaru — manual player account linking & Auth readiness (5 Desember 2026 WIB)
- 38 migrasi, 30 tabel semua RLS; 20261204233250 gasbola_manual_player_account_link (3394da13) tersimpan. Owner issue/cancel/approve, player claim 24h digest-only token, two-party consent, no access until approved, same stable player ID with original history; existing account membership blocked, no automatic merge.
- manual_player_account_link.sql (47f4e5b9) PASS; 27 earlier suites PASS ulang (28 total), synthetic rollback, 0 WARN/10 INFO, CI 687af437 run 47447417512 SUCCESS. L3.
- Auth readiness: URL and enabled publishable key verified, legacy auth.html remains GAS. Google provider config not accessible to connector, OAuth/redirect not verified. Next choose staging origin in existing repo, official pinned SDK PKCE, exact callback allowlist and Google config in dashboard, getUser + RPC/RLS, actual authenticated staging UAT, real admin bootstrap only after verification/approval. Do not copy secret/service_role to client or create duplicate app/database. Remaining account merge, claimant withdrawal, additional expiry/guard/concurrency tests, Storage and subsequent product phases pending. Jangan ulang 38 migrasi; PR91 draft, main/legacy tetap.

### Checkpoint terbaru — Supabase frontend integration slice (5 Desember 2026 WIB)
- No new migration: 38 migrations, 30 tables all RLS, 28 SQL suites last PASS. Prior CI 5cdba32b run 47448014210 SUCCESS.
- Temporary branch-only supabase-preview.html and assets/supabase/* with disabled exact origin config, PKCE/getUser, isolated sessionStorage, RPC allowlist, same-session retry IDs, stale-session protection, profile/onboarding/invite/claim/approved club agenda and roster/admin queue. Legacy app unchanged. No secret or key committed, no deployment. Not full workspace.
- Added Node and mock browser tests. CI run 47448826160 job 145445076141 syntax, unit and new mock browser steps SUCCESS; full CI IN_PROGRESS. Isolated committed adapter mock test PASS with URL shim; real Google OAuth unverified. SDK 2.120.0 npm confirmed, exact CDN file/integrity pending. L3.
- Next inspect existing Google provider in correct Supabase dashboard, confirm exact staging origin and callback allowlist, verify SDK integrity, activate staging config only, real owner/member/admin UAT then integrate into existing shell and remove temporary harness. No duplicate app/database/hosting, no production or actual admin activation without explicit authorization.

### Checkpoint terbaru — konfigurasi Google OAuth (5 Desember 2026 WIB)
- Owner verified existing Google client reused, legacy URI retained, Supabase callback saved, new secret entered directly to Supabase (old retained), Google ENABLED screenshot. Owner confirmed saved exact preview redirect URL; Site URL unchanged. No secrets captured; actual OAuth untested.
- CI 75a5edb5 run 47449035909 SUCCESS; preview CI 47448826160 SUCCESS. SDK exact CDN retrieval blocked locally; added npm-vs-CDN byte comparison and SHA-384 SRI CI gate fb48fc4d, status [{"id":47463285689,"status":"in_progress","conclusion":null}]. Verify success and pin SRI before activation.
- Require explicit approval for temporary publicly reachable preview on existing Pages path, not full PR91 merge, not new hosting, not legacy cutover. No admin provisioning. L3. Main/legacy untouched.

### Checkpoint persetujuan preview — 5 Desember 2026 WIB
- Owner approval on 5 December 2026: explicit consent to publish ONLY the temporary Supabase preview on the existing GitHub Pages path after SDK integrity and CI gates. SDK npm/CDN comparison, Node tests and preview browser step verified SUCCESS in run 47463285689 job 145493797489; full CI still in progress and job log not yet retrievable (404). Do not deploy until SHA-384 SRI is obtained and pinned. No full PR91 merge, no legacy cutover, no new hosting and no actual admin provisioning.

## 5. Audit risiko dan gap yang wajib ditutup

Claude melaporkan 258 unit PASS dari ZIP, 33 gap/anomali, 28/32 tes browser menggunakan backend tiruan, snapshot 20×30.000 karakter dan global lock/revision, versi aset dan dokumen tersebar, CREATE/MONETIZE belum end-to-end. Perkiraan kapasitas 4–6 klub adalah asumsi, bukan pengukuran. Temuan harus ditelusuri ulang dari kode/runtime; pencarian kata bukan bukti ketiadaan fungsi. Belum audit XSS dan lintas klub lengkap. Jangan hapus 138 file yang diduga tidak dirujuk sebelum dependency audit. CI hijau tidak membuktikan hasil live.

Gap baru: skema kandidat belum import-ready; harus mencakup seluruh legacy IDs/field/action termasuk cross-club sparring, final formations, external match detail, event corrections, CMS, receipts, asset/media consent, AI outputs/ledger. Perlu isolasi demo secara struktural (mapping namespace saja belum cukup), identity mapping Google verified subject, jangan link lewat email saja. Periksa privasi per kolom/role, read projection tamu/pemain, role revocation, session validity, authorization server, SQL privilege, constraints, backup restore. Perlu audit drift dan lintas environment.

## 6. Antrean eksekusi yang harus dilanjutkan

Prioritas paling dekat: **M3 sporting transaction slice — agenda lifecycle + guest lifecycle + roster retirement + competition lock**, sambil memenuhi gate M1/M2 yang menjadi dependensi. Jangan melompat langsung ke AI atau mengulang tabel existing.
- Inventaris action/field domain lama (termasuk day.create/edit/close/reopen/cancel/archive/restore, guest.configure/apply/review/withdraw/remove, roster.add/status, season operations, competition/match.*). Buat mapping teruji dan kontrak kesetaraan. Semua writer yang mempengaruhi agenda/kapasitas/roster wajib mengikuti urutan lock konsisten; cek deadlock, role, idempotency dan expected revision. Uji kapasitas gabungan tamu+anggota, kuota GK, promosi antrean setelah penarikan, closed/locked agenda, invalid player/team, race dua sesi. Perbaiki gap sebelumnya, jangan hanya menambah tabel.
- Lanjut season, kompetisi, roster peserta, fixtures, matchday timer, event add/edit/void, finalisasi skor/statistik, koreksi resmi, formasi, cross-club sparring. Gunakan transaksi atomik, histori dan constraint lintas tenant/fixture. Bandingkan hasil dengan domain existing; tes matchday dua perangkat sebelum cutover.
- Selesaikan identitas/onboarding, role, approval/transfer, OAuth Google, demo isolation, private Storage dengan consent/signed URL; sebelum real import seluruh ID/relasi/asset harus dapat direkonsiliasi. Founder mungkin perlu mengatur Google Cloud OAuth via browser; satu langkah per pesan, jangan minta secret di chat.
- M4/M5: finance/Business Center dan Creative Studio berdasarkan dependency. Ledger klub terpisah dari platform/credit; integer IDR, invoice, bukti dan verifikasi manual, fulfillment, refund/reversal, idempotency, audit. Mulai Open Mabar end-to-end. Creative: manual editor dan output reusable terlebih dahulu, lalu AI quote/reserve/capture/release/refund, versioned skill/lock prompt, provider abstraction, budget, output validation dan job recovery. Jangan live external spend.
- M6: Super Admin, CMS, GROW, publikasi dan report; kontrol akses, provider, pricing, monitoring, kapasitas dan backup. Lengkapi semua alur manual inti dan siapkan konektor berbayar dalam mode off/dry-run.
- M7: frontend adapter kompatibel (jangan rewrite otomatis), hosting komersial-compatible berdasarkan persetujuan biaya, CI real integration, backup dan restore rehearsal. Ekspor sumber legacy privat, validate semua extension & data, mapping/reconcile count, ID, standings, financial balances, media checksum; freeze writes hanya setelah approval, final import, switch runtime, monitor. Rollback perlu rekonsiliasi write baru, jangan sekadar mengembalikan snapshot usang. Formal pilot setelah migration readiness; commercial go-live setelah UAT dan persetujuan provider/billing.

## 7. Definition of Done & tata kelola

Setiap slice mempunyai masalah pengguna, output usable, kontrak input/state/output, permission, audit, error/retry, test normal/negatif/replay/stale, rollback, dan lokasi UX. Status: planned / coded / tested isolated / integrated / deployed / real UAT / operational. Tidak boleh lompat status.

- GitHub: pakai branch/PR91 selama masih relevan dan terbuka; konsolidasikan sebelum merge setelah CI exact SHA, review dan persetujuan release. Hapus hanya branch terbukti merged/obsolete setelah dependency dan PR audit. Jangan membuat repo/copy baru.
- Supabase: simpan migrasi yang sudah diterapkan; audit RLS dan grants tiap perubahan, no public service key, no direct browser mutation untuk state sensitif; jangan mengandalkan security advisor saja. Backup private dan restore teruji sebelum impor. Jangan membuat branch database berbayar.
- No new charge. Jika diperlukan keputusan biaya, sebut harga aktual dan minta persetujuan. Jangan mengaktifkan payment, AI live atau billing.
- Handoff: perbarui bagian 4 dan prioritas dekat tiap checkpoint signifikan, STATUS.md untuk detail bukti. Jangan menjadikan dokumen baru sebagai pekerjaan utama. Jika tidak bisa akses connector, tulis UNVERIFIED dan minta satu tindakan yang spesifik, bukan mengarang.

## 8. Prompt pembuka sesi baru

Lanjutkan GASBOLA dari HANDOFF INDUK https://github.com/cuan74468-ux/gasbola/blob/migration/supabase-foundation/docs/HANDOFF-INDUK.md (jika branch sudah merged, baca file yang sama di main; telusuri PR91 dan PR penerus). Baca masterplan dan STATUS pada ref aktif, verifikasi main/head/CI dan Supabase target vtguqdxzexxztocspakr, lalu kerjakan prioritas pertama yang masih terbuka. Jangan mengulang pekerjaan, membuat database/repo/copy baru, mengubah production atau mengaktifkan biaya tanpa persetujuan. Eksekusi konkret, uji runtime, simpan migrasi/tes, perbarui checkpoint. Laporkan hasil nyata, gap dan satu tindakan founder jika diperlukan.
