# Pemeriksaan sebelum publikasi

- Periksa diff, file yang dilacak Git, dan riwayat perubahan untuk kredensial, ekspor database, atau data pribadi. Periksa juga lampiran, log CI, dan artefak rilis.
- Pastikan semua konfigurasi yang dikirim ke browser memang boleh dibaca publik. Simpan kredensial istimewa di sisi server.
- Untuk perubahan akses data, uji izin pengguna dan batas antar-klub di lingkungan uji. Periksa kebijakan akses tabel dan penyimpanan yang terdampak.
- Cocokkan commit yang akan dirilis dengan hasil CI. Untuk migrasi atau aktivasi layanan, verifikasi prosedur pemulihan dan persetujuan pemilik.
- Jika menemukan rahasia yang pernah masuk Git, laporkan secara privat dan cabut atau rotasi kredensial yang terdampak. Tinjau riwayat serta artefak terkait.

[Pelaporan keamanan](../SECURITY.md)
