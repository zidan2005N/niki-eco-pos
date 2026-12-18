-- Rollback revisi POS Niki Eco (SQLite 3.35+).
-- Menghapus tabel opname/kartu stok baru dan kolom transaksi yang ditambahkan revisi ini.
-- Transaksi lama tetap ada. Nomor antrian, nama customer, dan no. HP pada transaksi baru ikut terhapus.

DROP INDEX IF EXISTS idx_stock_opname_tanggal;
DROP INDEX IF EXISTS idx_stock_movements_produk;
DROP TABLE IF EXISTS stock_opname_items;
DROP TABLE IF EXISTS stock_opname;
DROP TABLE IF EXISTS stock_movements;
DROP INDEX IF EXISTS idx_antrian_harian;

ALTER TABLE transaksi DROP COLUMN tanggal_wib;
ALTER TABLE transaksi DROP COLUMN no_antrian;
ALTER TABLE transaksi DROP COLUMN no_hp_customer;
ALTER TABLE transaksi DROP COLUMN nama_customer;
