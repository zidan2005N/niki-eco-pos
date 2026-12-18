# Catatan perubahan terhadap proposal

Keputusan ini mengikuti berkas instruksi pembangunan sistem dan isi proposal *Rancang Bangun Sistem Point of Sales pada Warung Mie Ayam Niki Eco*.

| Kode | Isi proposal | Yang diimplementasikan |
|---|---|---|
| D1 | ERD sempat memuat resep/bahan baku, sementara Bab 1 dan wawancara menyatakan resep adalah rahasia dapur | Hanya stok menu jadi. Tabel `bahan_produk` tidak dibuat. `inventaris` berelasi satu-satu dengan `produk`. |
| D2 | Web server disebut React.js | React untuk tampilan, Express untuk API. |
| D3 | Tabel uji memisahkan pesan "username tidak ditemukan" dan "password salah" | Satu pesan: "Username atau password salah." |
| D4 | Batasan masalah menyebut tunai / nontunai manual, proses bisnis menyebut Cash, QRIS, Transfer | Kasir memilih Tunai, QRIS, atau Transfer. Tidak ada payment gateway. Kembalian hanya untuk tunai. |
| D5 | Catatan revisi mock-up: tidak ada PPN | Total sama dengan subtotal. Tidak ada kolom pajak. |
| D6 | Laporan menyebut laba bersih, tetapi tidak ada harga modal di ERD awal | Kolom opsional `harga_modal`. Jika terisi, laporan menampilkan laba kotor, bukan laba bersih. |
| D7 | Rekonsiliasi saldo awal, penjualan, saldo akhir | Pemilik mengisi saldo awal dan kas fisik. Sistem menghitung penjualan tunai, saldo akhir, dan selisih. |
| D8 | Cara membuat akun kasir tidak dijelaskan | Halaman Pengguna untuk pemilik. |
| D9 | Lupa password dan hubungi admin | Tidak ada reset lewat email. Dialog meminta kasir menghubungi pemilik. |
| D10 | Nama tabel bahasa Indonesia | Dipertahankan. |

Contoh bahan baku pada tabel uji laporan (Beras Putih, Minyak Goreng) diganti menu jadi, misalnya Mie Ayam Bakso dan Es Jeruk Nipis, sesuai batasan penelitian.

Basis data purwarupa lokal memakai SQLite bawaan Node.js supaya `npm run dev` langsung berjalan tanpa instalasi MySQL. Struktur tabel mengikuti ERD final di atas.
