# Migration checkpoint — core agenda create/edit (4 December 2026 WIB)
- Revalidated target vtguqdxzexxztocspakr ACTIVE_HEALTHY and PR91 draft, baseline 92ae8bda9fbea2d3fe0b6b4006b0e0d363265996 CI run 47347759805 SUCCESS. Main unchanged at 85952a4a5c918cfcd081f2ba16a937bdb022def7.
- Applied and saved migrations 20261204135506_gasbola_agenda_core_save (commit 096f2c9365f9a12c4e95e0f4dca9623b72cb6441) and 20261204135542_gasbola_agenda_save_variable_fix (commit 78088cbf75f69bd64e58c15fd993cb52831f5fb4). Initial runtime edit failed due to invalid local variable qualification; corrected by explicit v_venue variable, then regression PASS. Eight migrations total, no new tables, no legacy data imported.
- RPC public.save_club_agenda: explicit core configuration, caller-generated stable agenda UUID and expected_revision=-1 for create, full replacement on edit; authorized OWNER/MATCH_ADMIN of approved club, same agenda row lock as RSVP, request receipt/replay, validate date, kind, venue, capacity 2–100 (legacy limit), keeper quota, waiting queue and combined approved guest/roster occupancy, preserve kind, schedule locks and external result guard, queue promotion. Fees integer IDR (configuration only; not ledger or payment); external opponent and 5–11 players per side. Configured guest cap preserved; reducing total below it rejected. Past creation denied intentionally; legacy history must use controlled importer. No direct client table write granted.
- Synthetic regression supabase/tests/agenda_core_save.sql commit 2d856b6515f2c0a0072bdc2268f616daf1ed827a PASS: create, external fields/fees, exact replay/conflicting request, edit, combined capacity/GK denial, waitlist disable denial, queue promotion, stale, kind change, invalid opponent/fee, closed agenda, member/cross-club denial, anon grant and receipt counts. Prior attendance and close/reopen SQL suites re-run PASS. Synthetic users/clubs/agendas/guests/receipts/history zero after rollback; security advisor 0 WARN, 4 intentional private deny-all INFO.
- Limitations: L3 isolated SQL only. Club defaults and private pending-owner setup, competition plan/preparation, draft formation/logo cleanup, guest offer fields and guest lifecycle, legacy ID/data mapping, competition/fixture lock test, role revocation and independent-session concurrency remain pending. Date semantics currently Jakarta. Frontend, OAuth, demo isolation, import, full schema drift review and live UAT not done. Next complete plan/preparation mapping, then guest lifecycle/cancel/archive/restore, roster retirement, season/competition/matchday. No production/GAS/Sheets/paid service changes. Recheck new head CI.
 
# Migration checkpoint — agenda close/reopen (4 December 2026 WIB)
- Revalidated sole project `vtguqdxzexxztocspakr` ACTIVE_HEALTHY, 21 tables with RLS and zero application rows. PR #91 was draft/unmerged at 809aedb6cb2bc30b6066a6c62223ede7229cb653; exact handoff CI run 47344587703 SUCCESS. Branch inventory returned 26 names on first page; cleanup not authorized or audited yet.
- Sixth migration `20261204134931_gasbola_agenda_close_reopen.sql` applied to Supabase and saved in commit c7b6a9e0ab4ba3c7751477d6b9138ac77bd924b1. Authenticated RPC `public.set_agenda_state` handles legacy day.close/day.reopen for approved clubs. Owner/Match Admin only, same club/membership/agenda lock order as attendance, expected agenda revision, exact retry and receipt audit, Jakarta date check, competition/external-result reopen guard, queue reconciliation on reopen. Shared existing private receipt log; no additional tables or client write grants. Pending private setup behavior not implemented.
- SQL synthetic regression `supabase/tests/agenda_close_reopen.sql` saved in commit 472161719ccd6a0e0ba01851d2cd8ffafd476427. PASS directly in PostgreSQL: close/reopen, duplicate/conflicting requests, stale, closed RSVP denial, automatic promotion, past/cancelled reopen denial, cross-club and MEMBER denial, anon privilege denial, receipt/history counts. Original attendance SQL regression re-run PASS. All synthetic application rows rolled back. Security advisor 0 WARN, 4 intentional private deny-all INFO. No separate-session concurrency, competition/external result fixture test, direct browser RPC, full schema drift audit, demo isolation or real UAT claim.
- Next: legacy day.create/edit mapping (capacity, fees, venue, external opponent/format, preparation and plan), guest configure/apply/review/withdraw/remove with same lock and audit, then cancel/archive/restore and roster retirement, competition and matchday. Require consistency with all capacity writers and lock ordering before activation. No cutover, frontend deployment, source GAS/Sheets mutation, paid provider or billing changes. Stage L3 (isolated SQL), not live. Latest CI must be rechecked for final documentation SHA.

# Migration checkpoint — attendance transaction (4 December 2026)
- Applied fifth migration `gasbola_attendance_transaction` on sole Supabase GASBOLA target. Added private request receipts and attendance history, per-agenda wait sequence, row-lock transaction and authenticated RPC `set_agenda_attendance`. No direct table writes granted. Private function checks auth.uid, approved club/membership/player and role; no anon execution. Uses Jakarta calendar date to match current pilot behavior.
- Verified directly in PostgreSQL: synthetic self/admin RSVP, capacity and reserved GK slot, automatic queue promotion, exact retry, conflicting request rejection, stale record rejection, closed agenda rejection, cross-club denial, member cannot change other player, audit counts. Reproducible rollback SQL: `supabase/tests/attendance_transaction.sql`. Synthetic users/clubs/receipts/history all zero after rollback. Security advisor reports only four intentional private deny-all INFO notices, no WARN in this scan.
- Limits: simultaneous independent sessions have NOT been load-tested; future guest approval/withdrawal, agenda changes, competition locks and roster retirement must adopt consistent agenda-lock ordering before activation. Actual OAuth, frontend integration, legacy import, full authorization audit and remaining sporting action contracts are still open. No pilot or commercial readiness claim. No change to live GAS or billing.

# Migration checkpoint — 4 December 2026 (candidate PR #91)
- Sole target Supabase project `vtguqdxzexxztocspakr` in GASBOLA organization (Free, Singapore), not the abandoned Bakso Len organization project. No legacy data imported or live endpoint switched.
- Four migrations applied and recorded in supabase/migrations: identity/tenant/roster, automatic RLS function permission hardening, sporting operations, sporting FK indexes. 17 public + 2 private tables, all RLS enabled. Direct client writes denied; transactional action implementation pending.
- Runtime synthetic SQL tests: own-club read / cross-club denial, invalid cross-club player and agenda FKs rejected, direct client writes denied. All synthetic rows rolled back; users, clubs, agendas and attendance counts zero. No actual OAuth or user UAT. Security advisor: two intentional private deny-all INFO notices; no WARN at checkpoint.
- Sporting foundation covers season, agendas, guests, attendance, competition/team/participant, fixtures/events, draft formation and external result storage. Exact legacy field mapping, final formations, cross-club sparring, role-based write API, roster/team validation, capacity and waitlist transaction, score derivation/correction, concurrent mutation and recovery are still open. Schema is NOT import-ready. No claims of feature completion.
- Next: finish sporting transaction contract and legacy mapping, then finance/business, creative/AI, CMS/admin, authentication/storage, runtime integration and controlled migration. Keep live GAS/Sheets unchanged. CI separate from database runtime validation.

# Status GASBOLA — 4 Desember 2026 (checkpoint workspace)
- GAS health screenshot owner confirms 1.9.35, enabled/signupOpen/pilotEnabled true; deployment v20 retained as previous rollback. Four editor audits passed (real revision42, demo13, capacity OK, isolated creator). PR89 merged `08b7fcc788ac8d69a97fb9f3af5df39d7a8b1b20`, main CI 47325887706 PASS. Active Pages asset revision not independently verified; screenshot old dashboard copy. No commercial activation claimed.
- Workspace patch: prioritize actual operational outcomes at dashboard, live data-driven next-step/status on 4 opportunity buttons, contextual catalogue create/edit/publish (Merchandise/Akademi/Venue) uses existing transaction runtime; no second catalog. Explicit indication when club allowance missing, version marker on business page, cache-bust pilot.js. Backend unchanged; no GAS recopy required for this patch. Full CI and Pages deployment required. Payment proof, manual settlement, paid AI execution remain incomplete. No new DB, no backup copy, no paid calls.

# Status GASBOLA — 4 Desember 2026
Arah produk aktif: [BUILD · MANAGE · GROW](PRODUCT-MASTERPLAN.md). Status runtime tidak sama dengan roadmap.
- Frontend baseline PR84 [CI SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47294745475), [Pages SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47295980819), main `fa0130a3b11d8648c226207f3a9067492b8dde7b`, [main CI SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47295981971).
- GAS v1.9.33: health screenshot Owner 14.53 WIB, four editor audits pass; external AI off per Owner report. Private backup and spreadsheet restore 39/39 verified. Runtime recovery and real UAT still open.
- PR85 v1.9.34 is draft, prior CI failed version assertions, corrected head 2d1320f51ed09d11a9caa22eeeb4b14ecd4411e5 awaits full validation. No payment/AI charges, no new deployment.
- PR67/74 candidate. OPEN BETA, not commercial GO LIVE.

## Historical audit (preserved)
# Status GASBOLA — 3 Desember 2026

Dokumen ini adalah titik masuk status pada tanggal audit. Catatan versi lama adalah arsip keputusan, bukan perintah deployment yang masih berlaku.

## Baseline terbaru — 3 Desember 2026, sesi akhir

- Frontend LIVE PILOT: [PR #65](https://github.com/cuan74468-ux/gasbola/pull/65), commit `89c07ff97610d3395141e04f22ef7a4b6668cadb`. [CI PASS](https://github.com/cuan74468-ux/gasbola/actions/runs/47087666081), [Pages SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47087663128).
- PR #62: MOTM sesi 3 per halaman; PR #64: dashboard/identity dan audit layout; PR #65: alur matchday dan pemisahan kesiapan bermain dari pembayaran. Baca diff masing-masing untuk detail.
- Audit branch: 17 branch non-main, seluruhnya 0 commit ahead, 0 PR terbuka. [Daftar pemulihan dan gate cleanup](BRANCH-HYGIENE-20261203-FINAL.md). [Cleanup SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47088600279); readback mengonfirmasi hanya `main`. Workflow satu kali dipensiunkan setelah verifikasi.
- Backend kandidat dalam repo v1.9.29; versi runtime tidak diverifikasi ulang pada audit ini. Tidak ada perubahan GAS, database, billing, akses atau deployment backend.
- UAT akun nyata, integrasi komersial dan audit keamanan penuh tetap belum disahkan. LIVE PILOT bukan GO LIVE komersial.

## Riwayat audit sebelumnya (arsip)

- LIVE PILOT frontend: PR [#46](https://github.com/cuan74468-ux/gasbola/pull/46), commit `66f5a8ceb07a68f2047e8c7e4858f784b19a4f90`, aset `pilot.js?rev=matchcontrols1` dan `club-gameplan.css?v=4`.
- CI rilis: [139 unit PASS, browser suite PASS](https://github.com/cuan74468-ux/gasbola/actions/runs/47033233494). [Pages rilis](https://github.com/cuan74468-ux/gasbola/actions/runs/47033231971).
- Backend terakhir dikonfirmasi oleh Owner: v1.9.28. Tidak ada deployment GAS baru dalam pembersihan repository.
- Cleanup PR [#47](https://github.com/cuan74468-ux/gasbola/pull/47), baseline audit `d01308e7d8b27f40fccd88b0db1139da7dd1d44a`: [CI PASS](https://github.com/cuan74468-ux/gasbola/actions/runs/47034290762), [Pages SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47034289135), [22 branch pekerjaan + 1 branch sementara dihapus](https://github.com/cuan74468-ux/gasbola/actions/runs/47034290788). Readback hanya main, PR terbuka 0.
- Rollback frontend: gunakan commit rilis atau revert perubahan yang bermasalah melalui PR; jangan downgrade GAS tanpa audit kompatibilitas data.

## Fase 0B — Pemeriksaan sintaks terpusat

- PR [#48](https://github.com/cuan74468-ux/gasbola/pull/48) merged pada `f9230cfd754cefc81bf67b2f3323ffad0e83b196`. Pemeriksaan 197 file terlacak (.js/.gs/.cjs; .mjs didukung), 140 unit test dan 30 browser suite [PASS](https://github.com/cuan74468-ux/gasbola/actions/runs/47039317306) pada kandidat `47e052552e441d911bf652686e46660702426c45`.
- Seluruh target sintaks lama dan perintah tes fungsional dipertahankan; 74 langkah sintaks diganti satu skrip. Tes regresi checker memverifikasi keempat format, path berspasi, file tidak terlacak, dan kegagalan pada sintaks invalid.
- [Pages SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47039741100). [Cleanup SUCCESS](https://github.com/cuan74468-ux/gasbola/actions/runs/47039742761), branch `fase-0b-check-syntax` telah dihapus, readback hanya main dan 0 PR terbuka. Workflow cleanup sementara dipensiunkan dalam commit administratif setelah verifikasi.
- Workflow PR menjadi gate merge setelah seluruh tes pada SHA tersebut lulus. Workflow push duplikat masih memasang Chromium ketika merge dilakukan; [CI pascamerge](https://github.com/cuan74468-ux/gasbola/actions/runs/47039742940) diperiksa terpisah. Tidak ada perubahan runtime aplikasi, GAS atau database.

## Lingkup pilot

Target 1 lapangan, 10–20 tim, akses gratis; target tim bukan perubahan batas jumlah klub backend. Persiapan klub sebelum rekrutmen, data demo terpisah, pembukuan mengikuti role. QRIS, referral DANA Bisnis, ticketing online, dan AI belum terhubung. Tidak ada klaim pembayaran otomatis. UAT akun nyata belum tercatat sebagai lulus. GO LIVE komersial belum disetujui.

## Audit repository

Baseline 378 file, 8.814.255 byte isi blob (bukan ukuran clone/history); 68 dokumen, 83 file tests, 22 kelompok blob identik. Referensi lokal langsung dari halaman entry/workspace yang diperiksa lengkap. Alias demo/legacy mengarah ke auth; manifest ganda identik dan dipertahankan karena kompatibilitas. Aset versi lama dipakai lintas runtime dan CI; jangan hapus berdasarkan nama atau kesamaan blob saja. Git menyimpan konten identik sebagai blob yang sama.

Repo publik. Pemeriksaan pola terbatas terhadap konfigurasi auth dan dua paket GAS utama tidak menemukan private key, token GitHub atau Google API key dalam bentuk literal yang diuji; bukan pemindaian seluruh history, secrets atau pentest. Endpoint publik bukan rahasia; kontrol akses harus server-side. Tidak ada ruleset yang dikembalikan API saat audit; pertimbangkan perlindungan main dan pemeriksaan wajib sebelum perubahan produk berikutnya, tanpa mengubah pengaturan akses secara sepihak.

Pemeliharaan ini: README dan indeks dokumen, .gitignore, serta pensiun workflow penghapusan sekali pakai. Tidak mengubah kode aplikasi, tes, backend, database, tag, release atau kebijakan role. Daftar pemulihan branch tetap tercatat dalam riwayat PR #47 dan dokumentasi privat.

Lihat [indeks dokumentasi](README.md).
