# GASBOLA — Matchday dan rilis backend kumulatif, 3 Desember 2026

## Status dan batasan

- PR #39, main f2ce114: frontend klasemen lengkap, logo skuad, clean sheet kiper, MOTM laga/sesi. Kandidat GAS v1.9.25, bukan bukti deployment backend.
- Kandidat berikutnya v1.9.26: hasil final pertandingan eksternal dan pengaturan statistik karier gol/assist. Fitur simpan mengikuti flag yang dikembalikan deployment backend; backend lama tetap memakai alur lama.
- Satu agenda eksternal menghasilkan satu catatan hasil final. Nama lawan merupakan nama informasional, bukan akun, persetujuan sparring atau skuad fiktif. Hasil tidak dimasukkan ke klasemen internal. Tidak ada timer atau timeline kejadian eksternal pada revisi ini.
- Pengurus memilih peserta aktual dari kehadiran yang disetujui (dan tamu disetujui). Gol yang teratribusi tidak boleh melebihi skor klub, own goal tidak boleh melebihi skor lawan, assist tidak melebihi gol tercatat dan tidak dapat seluruhnya terkait gol sendiri. Save tidak mengubah skor. MOTM dan clean sheet hanya untuk pemain aktual; clean sheet hanya kiper ketika skor lawan nol.
- Owner/Match Admin dapat menyimpan hasil awal. Koreksi hasil final hanya Owner dengan alasan; snapshot sebelumnya disimpan di audit privat. Setelah final, agenda, RSVP dan arsip terkunci. Statistik karier direkalkulasi dari hasil terkini, bukan ditambah ulang sebagai ledger.
- Pada finalisasi setiap laga, pilihan hitung gol dan assist ke karier default aktif. Pilihan tidak mengubah skor, klasemen, catatan pertandingan atau top scorer kompetisi. Data lama tanpa pengaturan memakai default aktif.
- Logo skuad tetap JPEG 256 x 256 dalam penyimpanan privat yang ada. Pada perubahan jumlah tim/hapus rencana, hanya slot tak terpakai dibersihkan dalam batch bersama revisi. Arsip mempertahankan logo. Kapasitas media 160 entri per store; kapasitas snapshot 600.000 karakter. Jangan menaikkan batas tanpa audit beban, kuota dan desain penyimpanan.
- Formasi draft persisten sebelum pembagian pemain, aturan detail toggle statistik lain, timeline eksternal, dan UAT akun klub aktual tetap memerlukan validasi lanjutan.

## Rilis aman

1. Cek exact commit kandidat, CI push dan PR; merge hanya revisi lulus. Verifikasi Pages dan CI main.
2. Verifikasi backup privat terbaru: snapshot reguler/demo serta media; cek struktur, revisi dan perubahan sejak backup. Pada pemeriksaan 3 Desember snapshot bisnis dan media backup PRE v1.9.25 identik dengan aktif (reguler rev29; demo rev2; media 6/1). Pemeriksaan tersebut bukan uji restore seluruh tab.
3. Gunakan project GASBOLA — Auth STAGING yang sama. Jangan membuat spreadsheet, project, atau endpoint baru. Ganti paket kode kumulatif dengan gas/pilot/Pilot.gs dari commit yang lulus; pertahankan Script Properties dan izin deployment.
4. Jalankan auditPilotRelease dan auditDemoCuanHoki dalam editor Apps Script. Kedua hasil harus PASS, issues kosong, versi kandidat tepat, data utama dan demo terisolasi.
5. Setelah persetujuan Owner, edit deployment aktif dengan versi baru, bukan membuat deployment baru. Verifikasi respons health endpoint: service GASBOLA_AUTH_STAGING, versi kandidat, flags sesuai mandat.
6. UAT nyata: Owner dan Match Admin mengatur agenda/season, kehadiran dan susunan tim, logo, event dan hasil; pemain hanya membaca hasil, stats dan hak sesuai peran. Uji reference tester tanpa mengubah akun demo atau data lain.
7. Jika terjadi kegagalan, hentikan mutasi fitur baru. Rollback frontend ke revisi terakhir baik. Jangan downgrade backend setelah mutasi dengan field baru tanpa audit kompatibilitas dan backup/restore terkendali.

Bukti: PR #39, run 47001015702 dan 47001375196. Kandidat berikutnya mengikuti bukti CI exact head PR terkait.
