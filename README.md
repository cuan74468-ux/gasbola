# GASBOLA

Aplikasi pengelolaan klub sepak bola, futsal, dan mini soccer oleh Linggau AI Studio. Pengurus klub dapat mengelola skuad, jadwal, kehadiran, dan hasil pertandingan. GASBOLA masih dalam tahap uji coba.

[Aplikasi](https://cuan74468-ux.github.io/gasbola/) · [Dokumentasi](docs/README.md) · [Keamanan](SECURITY.md)

## Pengembangan

Frontend menggunakan HTML, CSS, dan JavaScript tanpa proses build. Halaman utama ada di `index.html`, halaman masuk di `auth.html`, dan ruang klub di `app.html`. Kode integrasi Supabase ada di `assets/supabase/`, migrasi PostgreSQL di `supabase/`, dan kode Google Apps Script lama di `gas/`.

Jalankan pemeriksaan sintaks dan uji unit dari direktori utama dengan Node.js 22.

```sh
node scripts/check-syntax.cjs
node --test tests/*.test.cjs
```
