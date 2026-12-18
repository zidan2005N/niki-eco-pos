const bcrypt = require("bcryptjs");
require("dotenv").config();
const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");

async function main() {
  const root = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
  });

  const schema = fs.readFileSync(path.join(__dirname, "../sql/schema.sql"), "utf8");
  await root.query(schema);
  await root.changeUser({ database: process.env.DB_NAME || "niki_eco_pos" });

  const hashPemilik = await bcrypt.hash("pemilik123", 10);
  const hashKasir = await bcrypt.hash("kasir123", 10);

  await root.query("DELETE FROM pemakaian_bahan");
  await root.query("DELETE FROM item_transaksi");
  await root.query("DELETE FROM transaksi");
  await root.query("DELETE FROM stok_masuk");
  await root.query("DELETE FROM bahan_produk");
  await root.query("DELETE FROM produk");
  await root.query("DELETE FROM inventaris");
  await root.query("DELETE FROM kas_harian");
  await root.query("DELETE FROM pengguna");

  await root.query(
    "INSERT INTO pengguna (nama_pengguna, kata_sandi, peran) VALUES (?, ?, 'Pemilik'), (?, ?, 'Kasir')",
    ["pemilik", hashPemilik, "kasir", hashKasir]
  );

  const [users] = await root.query("SELECT id_pengguna, peran FROM pengguna");
  const idPemilik = users.find((u) => u.peran === "Pemilik").id_pengguna;
  const idKasir = users.find((u) => u.peran === "Kasir").id_pengguna;

  const bahan = [
    ["Mie basah", 40, "porsi", 10],
    ["Daging ayam suwir", 8000, "gram", 1500],
    ["Bakso sapi", 120, "buah", 30],
    ["Sayuran (sawi)", 4000, "gram", 800],
    ["Kuah kaldu", 20000, "ml", 4000],
    ["Bawang goreng", 1500, "gram", 300],
    ["Teh", 80, "sachet", 20],
    ["Jeruk peras", 50, "buah", 12],
    ["Gula", 5000, "gram", 1000],
    ["Air mineral gelas", 48, "pcs", 12],
  ];
  for (const b of bahan) {
    await root.query(
      "INSERT INTO inventaris (nama_bahan, jumlah_stok, satuan, stok_minimum) VALUES (?, ?, ?, ?)",
      b
    );
  }
  const [inv] = await root.query("SELECT id_bahan, nama_bahan FROM inventaris");
  const bid = Object.fromEntries(inv.map((i) => [i.nama_bahan, i.id_bahan]));

  const produk = [
    ["Mie Ayam Original", 15000, "Mie Ayam", 1, "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=400"],
    ["Mie Ayam Bakso", 18000, "Mie Ayam", 1, "https://images.unsplash.com/photo-1617093727343-374698b1b08d?w=400"],
    ["Mie Ayam Komplit", 22000, "Mie Ayam", 1, "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400"],
    ["Bakso Kuah", 16000, "Bakso", 1, "https://images.unsplash.com/photo-1526318896980-cf78c088247c?w=400"],
    ["Es Teh Manis", 5000, "Minuman", 1, "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400"],
    ["Es Jeruk", 7000, "Minuman", 1, "https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?w=400"],
    ["Air Mineral", 4000, "Minuman", 1, "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400"],
    ["Mie Ayam Spesial (Habis)", 25000, "Mie Ayam", 0, "https://images.unsplash.com/photo-1617093727343-374698b1b08d?w=400"],
  ];
  for (const p of produk) {
    await root.query(
      "INSERT INTO produk (nama_produk, harga, kategori, tersedia, foto_url) VALUES (?, ?, ?, ?, ?)",
      p
    );
  }
  const [prods] = await root.query("SELECT id_produk, nama_produk FROM produk");
  const pid = Object.fromEntries(prods.map((p) => [p.nama_produk, p.id_produk]));

  const resep = [
    [pid["Mie Ayam Original"], bid["Mie basah"], 1],
    [pid["Mie Ayam Original"], bid["Daging ayam suwir"], 80],
    [pid["Mie Ayam Original"], bid["Sayuran (sawi)"], 30],
    [pid["Mie Ayam Original"], bid["Kuah kaldu"], 250],
    [pid["Mie Ayam Original"], bid["Bawang goreng"], 5],
    [pid["Mie Ayam Bakso"], bid["Mie basah"], 1],
    [pid["Mie Ayam Bakso"], bid["Daging ayam suwir"], 80],
    [pid["Mie Ayam Bakso"], bid["Bakso sapi"], 3],
    [pid["Mie Ayam Bakso"], bid["Sayuran (sawi)"], 30],
    [pid["Mie Ayam Bakso"], bid["Kuah kaldu"], 250],
    [pid["Mie Ayam Komplit"], bid["Mie basah"], 1],
    [pid["Mie Ayam Komplit"], bid["Daging ayam suwir"], 100],
    [pid["Mie Ayam Komplit"], bid["Bakso sapi"], 4],
    [pid["Mie Ayam Komplit"], bid["Sayuran (sawi)"], 40],
    [pid["Mie Ayam Komplit"], bid["Kuah kaldu"], 300],
    [pid["Bakso Kuah"], bid["Bakso sapi"], 6],
    [pid["Bakso Kuah"], bid["Kuah kaldu"], 300],
    [pid["Bakso Kuah"], bid["Sayuran (sawi)"], 20],
    [pid["Es Teh Manis"], bid["Teh"], 1],
    [pid["Es Teh Manis"], bid["Gula"], 15],
    [pid["Es Jeruk"], bid["Jeruk peras"], 1],
    [pid["Es Jeruk"], bid["Gula"], 12],
    [pid["Air Mineral"], bid["Air mineral gelas"], 1],
  ];
  for (const r of resep) {
    await root.query(
      "INSERT INTO bahan_produk (id_produk, id_bahan, jumlah_dibutuhkan) VALUES (?, ?, ?)",
      r
    );
  }

  await root.query("INSERT INTO kas_harian (tanggal, saldo_awal, catatan) VALUES (CURDATE(), 200000, 'Modal kas pagi')");

  const sample = [
    [idKasir, "Cash", [[pid["Mie Ayam Original"], 2, 15000], [pid["Es Teh Manis"], 2, 5000]]],
    [idKasir, "QRIS", [[pid["Mie Ayam Bakso"], 1, 18000], [pid["Es Jeruk"], 1, 7000]]],
    [idPemilik, "Transfer", [[pid["Mie Ayam Komplit"], 1, 22000], [pid["Air Mineral"], 1, 4000]]],
    [idKasir, "Cash", [[pid["Bakso Kuah"], 2, 16000]]],
  ];

  for (const [uid, metode, items] of sample) {
    const total = items.reduce((s, it) => s + it[1] * it[2], 0);
    const [trx] = await root.query(
      "INSERT INTO transaksi (id_pengguna, subtotal, total_harga, metode_pembayaran) VALUES (?, ?, ?, ?)",
      [uid, total, total, metode]
    );
    const tid = trx.insertId;
    for (const [idp, qty, harga] of items) {
      await root.query(
        "INSERT INTO item_transaksi (id_transaksi, id_produk, jumlah, harga_saat_transaksi) VALUES (?, ?, ?, ?)",
        [tid, idp, qty, harga]
      );
      const [bom] = await root.query(
        "SELECT id_bahan, jumlah_dibutuhkan FROM bahan_produk WHERE id_produk = ?",
        [idp]
      );
      for (const b of bom) {
        const need = Number(b.jumlah_dibutuhkan) * qty;
        await root.query("UPDATE inventaris SET jumlah_stok = jumlah_stok - ? WHERE id_bahan = ?", [
          need,
          b.id_bahan,
        ]);
        await root.query(
          "INSERT INTO pemakaian_bahan (id_bahan, id_transaksi, jumlah) VALUES (?, ?, ?)",
          [b.id_bahan, tid, need]
        );
      }
    }
  }

  console.log("Seed selesai.");
  console.log("Pemilik  : pemilik / pemilik123");
  console.log("Kasir    : kasir / kasir123");
  await root.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
