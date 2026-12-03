# GASBOLA

Platform pengelolaan klub, kreator konten dan komunitas sepak bola, futsal, dan mini soccer oleh **Linggau AI Studio**.

[Website](https://cuan74468-ux.github.io/gasbola/) · [Masuk](https://cuan74468-ux.github.io/gasbola/auth.html) · [Dokumentasi](docs/README.md) · [Status rilis](docs/STATUS.md)

**LIVE PILOT** — kelola klub, anggota, agenda, kompetisi, formasi, statistik, konten dan rencana bisnis. Pembayaran otomatis dan bantuan AI belum aktif.

## Teknologi

GitHub Pages · HTML/CSS/JavaScript · Google Apps Script · Google Sheets privat. Frontend tidak memerlukan build.

## Struktur

| Lokasi | Fungsi |
| --- | --- |
| `index.html`, `auth.html`, `app.html` | Halaman publik, login, ruang klub |
| `assets/brand/`, `assets/v043b/` | Desain dan modul workspace aktif (bersama dependensi versi lain) |
| `gas/pilot/Pilot.gs` | Paket backend pilot kumulatif |
| `pilot/`, `auth/` | Domain dan kontrak autentikasi |
| `tests/`, `.github/workflows/ci.yml` | Pengujian dan CI |
| `docs/` | Dokumentasi teknis dan riwayat keputusan |

## Pengembangan

Gunakan branch terfokus untuk perubahan aplikasi, jalankan CI, lalu merge setelah audit. Pertahankan isolasi demo/reguler dan kontrol role. Perubahan GAS/database memerlukan audit, backup dan persetujuan terpisah. Jangan menyimpan data pribadi, kredensial, Script Properties atau backup database dalam repo publik.

`main` adalah jalur rilis. UAT akun asli diperlukan sebelum GO LIVE komersial.
