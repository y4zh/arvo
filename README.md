# arvo

Aplikasi web Lost & Found QR untuk barang pribadi (`arvo.ilyaswilian.web.id`).

## Fitur Utama

- **Penemu (tanpa login):** beranda pencarian kode barang manual, daftar hanya barang berstatus Hilang, halaman detail barang Aman (kontak pemilik disembunyikan di server), halaman detail barang Hilang (banner hilang, lokasi terakhir, kronologi, tombol Chat WhatsApp `wa.me` dan Instagram), serta form titip info.
- **Pemilik (login):** dasbor ringkasan Total/Aman/Hilang, pencarian barang, tambah/ubah/hapus barang, pratinjau QR dan unduh label 3x3 cm, 5x5 cm, serta lembar cetak A4 isi 6 stiker dengan garis potong, kotak masuk laporan penemu, dan profil kontak plus notifikasi Web Push (VAPID) / email cadangan (Resend).

## Menjalankan Lokal (Tanpa Kredensial Eksternal)

```bash
npm install
npm run db:setup
npm run dev
```

Buka `http://localhost:5173`.

- Database default lokal: `file:local.db`
- Foto unggahan lokal disimpan di `data/uploads/`
- Web Push dan Resend hanya aktif bila variabel lingkungannya diisi (lihat `.env.example`).

## Perintah Pengujian

```bash
npm run typecheck
npm run build
npm run test:unit
npm run test:e2e
```
