# GASBOLA — Blueprint 01

> **Arah produk aktif (4 Desember 2026):** [Product Masterplan](PRODUCT-MASTERPLAN.md) berlaku untuk pengembangan baru. Dokumen ini tetap rekaman keputusan/versi pada tanggal asal; fakta audit dan pembatasan keamanan tidak dihapus. Manual gratis lengkap, AI kontekstual berbayar opsional, output nyata dan pemisahan revenue klub/platform menjadi standar baru.
Tanggal: 1 Desember 2026. Owner: Linggau AI Studio.

## Tujuan
Eksperimen pembelajaran berbasis masukan calon pengguna. Belum ada transaksi, kontrak, data klien, atau bukti validasi kebutuhan. Fokus: kegiatan rutin komunitas, bukan liga profesional.

## Alur
Pengurus membuat jadwal (jenis olahraga, waktu, lapangan, biaya, kuota), membagikan tautan WhatsApp, pemain mendaftar dan mendapat slot atau antrean, pengurus mengunci roster serta tagihan, bendahara mengonfirmasi pembayaran, kapten menyusun tim, mencatat kehadiran/hasil, dan mengarsipkan kegiatan.

## Ruang lingkup tahap 1
Demo lokal untuk melihat dan mencoba alur jadwal, daftar pemain, pembatalan, antrean, penguncian patungan, pencatatan pembayaran simulasi, pembagian tim dan salin rekap. Tidak ada QRIS aktif, kredensial, nama asli atau API publik. Gunakan nama fiktif. Reload mengembalikan fixture.

## Arsitektur
HTML/CSS/JS no-build pada Pages (demo publik). GAS terikat Sheet privat untuk STAGING; Drive aset privat. Satu instans per komunitas jika kelak komersial. Evaluasi kebijakan hosting saat masuk produksi. Tidak ada layanan berbayar.

## Gate backend
Kode v1.0.0 lama dipertahankan sebagai kandidat; GB_STAGING_API_ENABLED harus tetap tidak disetel/false. setupDatabase mengisi fixture dan PIN di spreadsheet terikat; jangan gunakan data asli. Deployment belum dilakukan. Sebelum API diaktifkan, perlu audit identitas pemain permanen, autentikasi/session, privasi endpoint, pembayaran dan audit ledger, roster lock, pembatalan/refund, penyimpanan statistik per pertandingan di Sheet, batas kuota, serta uji runtime. Skema kandidat awal belum final. Jangan gunakan API untuk produksi.
