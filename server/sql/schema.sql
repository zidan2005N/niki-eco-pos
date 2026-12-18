-- Warung Mie Ayam Niki Eco — skema POS
CREATE DATABASE IF NOT EXISTS niki_eco_pos
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE niki_eco_pos;

CREATE TABLE IF NOT EXISTS pengguna (
  id_pengguna INT AUTO_INCREMENT PRIMARY KEY,
  nama_pengguna VARCHAR(100) NOT NULL UNIQUE,
  kata_sandi VARCHAR(255) NOT NULL,
  peran ENUM('Pemilik', 'Kasir') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS produk (
  id_produk INT AUTO_INCREMENT PRIMARY KEY,
  nama_produk VARCHAR(150) NOT NULL,
  harga DECIMAL(12, 2) NOT NULL,
  kategori VARCHAR(80) NOT NULL,
  tersedia BOOLEAN NOT NULL DEFAULT TRUE,
  foto_url VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventaris (
  id_bahan INT AUTO_INCREMENT PRIMARY KEY,
  nama_bahan VARCHAR(150) NOT NULL,
  jumlah_stok DECIMAL(12, 2) NOT NULL DEFAULT 0,
  satuan VARCHAR(40) NOT NULL,
  stok_minimum DECIMAL(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bahan_produk (
  id_produk INT NOT NULL,
  id_bahan INT NOT NULL,
  jumlah_dibutuhkan DECIMAL(12, 3) NOT NULL,
  PRIMARY KEY (id_produk, id_bahan),
  CONSTRAINT fk_bp_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk) ON DELETE CASCADE,
  CONSTRAINT fk_bp_bahan FOREIGN KEY (id_bahan) REFERENCES inventaris(id_bahan) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS transaksi (
  id_transaksi INT AUTO_INCREMENT PRIMARY KEY,
  id_pengguna INT NOT NULL,
  subtotal DECIMAL(12, 2) NOT NULL,
  total_harga DECIMAL(12, 2) NOT NULL,
  metode_pembayaran ENUM('Cash', 'Transfer', 'QRIS') NOT NULL,
  tanggal_transaksi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_trx_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna)
);

CREATE TABLE IF NOT EXISTS item_transaksi (
  id_item_transaksi INT AUTO_INCREMENT PRIMARY KEY,
  id_transaksi INT NOT NULL,
  id_produk INT NOT NULL,
  jumlah INT NOT NULL,
  harga_saat_transaksi DECIMAL(12, 2) NOT NULL,
  CONSTRAINT fk_item_trx FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi) ON DELETE CASCADE,
  CONSTRAINT fk_item_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
);

CREATE TABLE IF NOT EXISTS stok_masuk (
  id_stok_masuk INT AUTO_INCREMENT PRIMARY KEY,
  id_bahan INT NOT NULL,
  jumlah DECIMAL(12, 2) NOT NULL,
  id_pengguna INT NOT NULL,
  catatan VARCHAR(255) NULL,
  tanggal TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sm_bahan FOREIGN KEY (id_bahan) REFERENCES inventaris(id_bahan),
  CONSTRAINT fk_sm_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna)
);

CREATE TABLE IF NOT EXISTS pemakaian_bahan (
  id_pemakaian INT AUTO_INCREMENT PRIMARY KEY,
  id_bahan INT NOT NULL,
  id_transaksi INT NOT NULL,
  jumlah DECIMAL(12, 3) NOT NULL,
  tanggal TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pb_bahan FOREIGN KEY (id_bahan) REFERENCES inventaris(id_bahan),
  CONSTRAINT fk_pb_trx FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS kas_harian (
  id_kas INT AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL UNIQUE,
  saldo_awal DECIMAL(12, 2) NOT NULL DEFAULT 0,
  catatan VARCHAR(255) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
