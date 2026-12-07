# GASBOLA

Platform pengembangan klub sepak bola, futsal dan mini soccer — BUILD · MANAGE · GROW — fasilitas manual gratis dan AI opsional berbasis kredit, dikembangkan oleh **Linggau AI Studio**.

[Website](https://cuan74468-ux.github.io/gasbola/) · [Masuk](https://cuan74468-ux.github.io/gasbola/auth.html) · [Dokumentasi](docs/README.md) · [Status rilis](docs/STATUS.md) · [Handoff induk](docs/HANDOFF-INDUK.md)

**Pilot / UAT — bukan klaim GO LIVE komersial.** Product masterplan: [BUILD · MANAGE · GROW](docs/PRODUCT-MASTERPLAN.md). Verifikasi deployment, akun nyata, dan gate pembayaran/AI secara terpisah dari CI.

## Arsitektur repository

GitHub Pages · HTML/CSS/JavaScript tanpa build · Supabase/PostgreSQL untuk jalur canonical yang digate · Google Apps Script/Sheets sebagai jalur legacy/kompatibilitas. Kebijakan `supabaseOnly` masih false pada baseline 7 Desember 2026; jangan menganggap legacy telah diputus.

| Lokasi | Fungsi |
| --- | --- |
| `index.html`, `auth.html`, `app.html` | Halaman publik, login, ruang klub |
| `assets/supabase/` | Auth, adapter, release gates dan workspace canonical |
| `supabase/` | Migrasi, kandidat SQL, fungsi dan pengujian backend |
| `assets/brand/`, `assets/v043b/` | Desain dan modul workspace (bersama dependensi versi lain) |
| `gas/`, `pilot/`, `auth/` | Backend legacy, domain dan kontrak autentikasi |
| `tests/`, `.github/workflows/` | Pengujian dan CI |
| `docs/` | Status, keputusan dan riwayat teknis |

## Pengembangan

`main` adalah jalur rilis dan sumber rujukan utama. Perubahan aplikasi melalui review dan CI pada SHA yang tepat; jangan merge ulang branch yang PR-nya sudah merged. Cleanup branch menunggu verifikasi ancestry, dependency dan kemampuan penghapusan resmi. Jangan hapus aset versi lama berdasarkan nama saja.

Pertahankan isolasi demo/reguler, kontrol role, integritas data dan rollback. Perubahan database, cutover, aktivasi provider atau biaya memerlukan persetujuan tersendiri. Jangan menyimpan data pribadi, kredensial atau backup database di repo publik.
