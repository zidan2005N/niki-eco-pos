# POS Warung Mie Ayam Niki Eco

Sistem kasir berbasis web untuk Warung Mie Ayam Niki Eco. Modul yang ada: login dua peran, kasir, stok menu jadi, katalog produk, dashboard, laporan, rekonsiliasi kas, dan akun pengguna.

Pencatatan mengikuti keputusan proposal: stok yang dipotong adalah **menu jadi** (porsi, gelas, pcs), bukan resep atau bahan baku. Tidak ada pajak dan tidak ada payment gateway. QRIS dan transfer hanya dicatat setelah kasir memastikan uang sudah masuk.

## Menjalankan

Dari folder proyek:

```bash
npm install
npm run dev
```

Buka http://localhost:5173

Database SQLite dibuat otomatis di `server/data/niki.sqlite` saat API pertama kali jalan. Tidak perlu MySQL atau Docker.

| Peran | Username | Kata sandi | Halaman awal |
|---|---|---|---|
| Pemilik | `pemilik` | `NikiEco2026!` | Dashboard |
| Kasir | `kasir` | `KasirNiki2026!` | POS |

Untuk mengosongkan data demo, hentikan server lalu hapus file `server/data/niki.sqlite`, kemudian jalankan lagi `npm run dev`.

## Catatan untuk laporan PA

Proposal menulis database MySQL. Di komputer pengembangan ini MySQL dan Docker tidak terpasang, jadi purwarupa yang bisa langsung diuji memakai SQLite dengan tabel yang sama: `pengguna`, `produk`, `inventaris`, `transaksi`, `item_transaksi`, `pergerakan_stok`, dan `rekonsiliasi_kas`. Selisih lain terhadap naskah proposal dicatat di `docs/CATATAN_PERUBAHAN_PROPOSAL.md`.
