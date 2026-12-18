const pool = require("../config/db");

async function checkout(req, res) {
  const { items, metode_pembayaran } = req.body;
  const methods = ["Cash", "Transfer", "QRIS"];
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Keranjang masih kosong." });
  }
  if (!methods.includes(metode_pembayaran)) {
    return res.status(400).json({ message: "Metode pembayaran tidak valid." });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let subtotal = 0;
    const lines = [];
    for (const item of items) {
      const [produkRows] = await conn.query(
        "SELECT * FROM produk WHERE id_produk = ? FOR UPDATE",
        [item.id_produk]
      );
      const produk = produkRows[0];
      if (!produk || !produk.tersedia) {
        throw Object.assign(new Error(`${produk?.nama_produk || "Menu"} tidak tersedia.`), {
          status: 400,
        });
      }
      const qty = Number(item.jumlah);
      if (!qty || qty < 1) {
        throw Object.assign(new Error("Jumlah item tidak valid."), { status: 400 });
      }
      const harga = Number(produk.harga);
      subtotal += harga * qty;
      lines.push({ produk, qty, harga });
    }

    const needs = new Map();
    for (const line of lines) {
      const [bom] = await conn.query(
        "SELECT id_bahan, jumlah_dibutuhkan FROM bahan_produk WHERE id_produk = ?",
        [line.produk.id_produk]
      );
      for (const b of bom) {
        const key = b.id_bahan;
        const need = Number(b.jumlah_dibutuhkan) * line.qty;
        needs.set(key, (needs.get(key) || 0) + need);
      }
    }

    for (const [id_bahan, need] of needs.entries()) {
      const [stokRows] = await conn.query(
        "SELECT nama_bahan, jumlah_stok, satuan FROM inventaris WHERE id_bahan = ? FOR UPDATE",
        [id_bahan]
      );
      const stok = stokRows[0];
      if (!stok || Number(stok.jumlah_stok) < need) {
        throw Object.assign(
          new Error(
            `Stok ${stok?.nama_bahan || "bahan"} tidak mencukupi (butuh ${need} ${stok?.satuan || ""}).`
          ),
          { status: 400 }
        );
      }
    }

    const [trx] = await conn.query(
      `INSERT INTO transaksi (id_pengguna, subtotal, total_harga, metode_pembayaran)
       VALUES (?, ?, ?, ?)`,
      [req.user.id_pengguna, subtotal, subtotal, metode_pembayaran]
    );
    const id_transaksi = trx.insertId;

    for (const line of lines) {
      await conn.query(
        `INSERT INTO item_transaksi (id_transaksi, id_produk, jumlah, harga_saat_transaksi)
         VALUES (?, ?, ?, ?)`,
        [id_transaksi, line.produk.id_produk, line.qty, line.harga]
      );
    }

    for (const [id_bahan, need] of needs.entries()) {
      await conn.query(
        "UPDATE inventaris SET jumlah_stok = jumlah_stok - ? WHERE id_bahan = ?",
        [need, id_bahan]
      );
      await conn.query(
        "INSERT INTO pemakaian_bahan (id_bahan, id_transaksi, jumlah) VALUES (?, ?, ?)",
        [id_bahan, id_transaksi, need]
      );
    }

    await conn.commit();
    res.status(201).json({
      id_transaksi,
      subtotal,
      total_harga: subtotal,
      metode_pembayaran,
      message: "Pembayaran berhasil. Stok inventaris telah dipotong.",
    });
  } catch (err) {
    await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    throw err;
  } finally {
    conn.release();
  }
}

async function recentTransactions(req, res) {
  const limit = Number(req.query.limit || 10);
  const [rows] = await pool.query(
    `SELECT t.*, p.nama_pengguna
     FROM transaksi t
     JOIN pengguna p ON p.id_pengguna = t.id_pengguna
     ORDER BY t.tanggal_transaksi DESC
     LIMIT ?`,
    [limit]
  );
  res.json(rows);
}

async function getTransaction(req, res) {
  const [rows] = await pool.query(
    `SELECT t.*, p.nama_pengguna
     FROM transaksi t JOIN pengguna p ON p.id_pengguna = t.id_pengguna
     WHERE t.id_transaksi = ?`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ message: "Transaksi tidak ditemukan." });
  const [items] = await pool.query(
    `SELECT it.*, pr.nama_produk
     FROM item_transaksi it JOIN produk pr ON pr.id_produk = it.id_produk
     WHERE it.id_transaksi = ?`,
    [req.params.id]
  );
  res.json({ ...rows[0], items });
}

module.exports = { checkout, recentTransactions, getTransaction };
