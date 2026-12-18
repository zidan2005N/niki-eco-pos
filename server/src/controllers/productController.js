const pool = require("../config/db");

async function listProducts(req, res) {
  const { kategori, q, availableOnly } = req.query;
  let sql = "SELECT * FROM produk WHERE 1=1";
  const params = [];
  if (kategori && kategori !== "Semua") {
    sql += " AND kategori = ?";
    params.push(kategori);
  }
  if (q) {
    sql += " AND nama_produk LIKE ?";
    params.push(`%${q}%`);
  }
  if (availableOnly === "true") {
    sql += " AND tersedia = 1";
  }
  sql += " ORDER BY kategori, nama_produk";
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}

async function categories(_req, res) {
  const [rows] = await pool.query(
    "SELECT DISTINCT kategori FROM produk ORDER BY kategori"
  );
  res.json(rows.map((r) => r.kategori));
}

async function getProduct(req, res) {
  const [rows] = await pool.query("SELECT * FROM produk WHERE id_produk = ?", [
    req.params.id,
  ]);
  if (!rows[0]) return res.status(404).json({ message: "Produk tidak ditemukan." });
  const [bom] = await pool.query(
    `SELECT bp.id_bahan, bp.jumlah_dibutuhkan, i.nama_bahan, i.satuan
     FROM bahan_produk bp JOIN inventaris i ON i.id_bahan = bp.id_bahan
     WHERE bp.id_produk = ?`,
    [req.params.id]
  );
  res.json({ ...rows[0], resep: bom });
}

async function createProduct(req, res) {
  const { nama_produk, harga, kategori, tersedia = true, foto_url, resep = [] } = req.body;
  if (!nama_produk || harga == null || !kategori) {
    return res.status(400).json({ message: "Nama, harga, dan kategori wajib diisi." });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      "INSERT INTO produk (nama_produk, harga, kategori, tersedia, foto_url) VALUES (?, ?, ?, ?, ?)",
      [nama_produk, harga, kategori, tersedia ? 1 : 0, foto_url || null]
    );
    const id = result.insertId;
    for (const item of resep) {
      await conn.query(
        "INSERT INTO bahan_produk (id_produk, id_bahan, jumlah_dibutuhkan) VALUES (?, ?, ?)",
        [id, item.id_bahan, item.jumlah_dibutuhkan]
      );
    }
    await conn.commit();
    res.status(201).json({ id_produk: id });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function updateProduct(req, res) {
  const { nama_produk, harga, kategori, tersedia, foto_url, resep } = req.body;
  const id = req.params.id;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `UPDATE produk SET nama_produk = COALESCE(?, nama_produk),
        harga = COALESCE(?, harga), kategori = COALESCE(?, kategori),
        tersedia = COALESCE(?, tersedia), foto_url = COALESCE(?, foto_url)
       WHERE id_produk = ?`,
      [
        nama_produk ?? null,
        harga ?? null,
        kategori ?? null,
        typeof tersedia === "boolean" ? (tersedia ? 1 : 0) : null,
        foto_url ?? null,
        id,
      ]
    );
    if (Array.isArray(resep)) {
      await conn.query("DELETE FROM bahan_produk WHERE id_produk = ?", [id]);
      for (const item of resep) {
        await conn.query(
          "INSERT INTO bahan_produk (id_produk, id_bahan, jumlah_dibutuhkan) VALUES (?, ?, ?)",
          [id, item.id_bahan, item.jumlah_dibutuhkan]
        );
      }
    }
    await conn.commit();
    res.json({ message: "Produk diperbarui." });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function toggleAvailability(req, res) {
  const { tersedia } = req.body;
  await pool.query("UPDATE produk SET tersedia = ? WHERE id_produk = ?", [
    tersedia ? 1 : 0,
    req.params.id,
  ]);
  res.json({ message: "Ketersediaan diperbarui.", tersedia: !!tersedia });
}

async function deleteProduct(req, res) {
  await pool.query("DELETE FROM produk WHERE id_produk = ?", [req.params.id]);
  res.json({ message: "Produk dihapus." });
}

module.exports = {
  listProducts,
  categories,
  getProduct,
  createProduct,
  updateProduct,
  toggleAvailability,
  deleteProduct,
};
