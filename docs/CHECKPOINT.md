# Checkpoint 01 — 1 Desember 2026

> **Arah produk aktif (4 Desember 2026):** [Product Masterplan](PRODUCT-MASTERPLAN.md) berlaku untuk pengembangan baru. Dokumen ini tetap rekaman keputusan/versi pada tanggal asal; fakta audit dan pembatasan keamanan tidak dihapus. Manual gratis lengkap, AI kontekstual berbayar opsional, output nyata dan pemisahan revenue klub/platform menjadi standar baru.
- Owner menyetujui repository publik dan penggunaan data fiktif bila perlu.
- Repo awal berisi README; baseline backend 367 baris ditemukan dari pekerjaan terdahulu.
- Folder Drive proyek dan spreadsheet STAGING dengan lima header tab telah disiapkan. ID database privat tidak disimpan dalam repo.
- Kode backend kandidat dilindungi saklar default OFF; belum terhubung ke Sheet dan belum diuji pada GAS.
- Demo browser tidak berkomunikasi dengan GAS. Aksi demo tidak mengirim pesan atau melakukan pembayaran.
- Next: verifikasi CI/demo, aktifkan Pages secara terpisah, audit kontrak dan refactor backend, instalasi GAS oleh owner bila dibutuhkan, UAT calon pengguna, publikasi Pustaka setelah URL dan scope terverifikasi.

## Checkpoint 03 — Hotfix pemuatan
Owner melaporkan halaman kosong pada deployment redesign. CI lokal lulus 9 tes dan 5 viewport, sehingga cache campuran HTML/CSS/JS merupakan hipotesis, belum terbukti. Rilis v003 mengisolasi URL aset, menyediakan fallback HTML jika JS gagal, mempersempit frame ke 520px dan menyelaraskan token warna awal. Backend/database tetap tidak berubah. Lihat HANDOFF-20261201.md untuk target lanjutan.
