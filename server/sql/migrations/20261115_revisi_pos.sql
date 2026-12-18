-- Revisi POS Niki Eco (SQLite yang dipakai aplikasi).
-- Aman dijalankan ulang. Data transaksi lama tidak dihapus; kolom baru boleh NULL.
-- Aplikasi juga menjalankan perubahan yang sama saat server dinyalakan.

ALTER TABLE transaksi ADD COLUMN nama_customer TEXT;
ALTER TABLE transaksi ADD COLUMN no_hp_customer TEXT;
ALTER TABLE transaksi ADD COLUMN no_antrian INTEGER;
ALTER TABLE transaksi ADD COLUMN tanggal_wib TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_antrian_harian ON transaksi(tanggal_wib, no_antrian) WHERE no_antrian IS NOT NULL;

CREATE TABLE IF NOT EXISTS stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produk_id INTEGER NOT NULL,
  tipe TEXT NOT NULL CHECK (tipe IN ('masuk', 'keluar_penjualan', 'penyesuaian_opname')),
  qty INTEGER NOT NULL,
  stok_sebelum INTEGER NOT NULL,
  stok_sesudah INTEGER NOT NULL,
  referensi TEXT,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (produk_id) REFERENCES produk(id_produk),
  FOREIGN KEY (user_id) REFERENCES pengguna(id_pengguna)
);

CREATE TABLE IF NOT EXISTS stock_opname (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tanggal TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('selesai')),
  catatan TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES pengguna(id_pengguna)
);

CREATE TABLE IF NOT EXISTS stock_opname_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  opname_id INTEGER NOT NULL,
  produk_id INTEGER NOT NULL,
  stok_sistem INTEGER NOT NULL,
  stok_fisik INTEGER NOT NULL CHECK (stok_fisik >= 0),
  selisih INTEGER NOT NULL,
  keterangan TEXT,
  FOREIGN KEY (opname_id) REFERENCES stock_opname(id),
  FOREIGN KEY (produk_id) REFERENCES produk(id_produk)
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_produk ON stock_movements(produk_id, created_at);
CREATE INDEX IF NOT EXISTS idx_stock_opname_tanggal ON stock_opname(tanggal);
