const pool = require("../config/db");
const { stockStatus } = require("../utils/stock");

async function listInventory(_req, res) {
  const [rows] = await pool.query("SELECT * FROM inventaris ORDER BY nama_bahan");
  const items = rows.map((r) => ({
    ...r,
    status: stockStatus(r.jumlah_stok, r.stok_minimum),
  }));
  const categories = new Set(items.map((i) => i.satuan));
  const thinning = items.filter((i) => i.status !== "Cukup");
  res.json({
    items,
    widgets: {
      total_bahan: items.length,
      total_satuan: categories.size,
      stok_menipis: thinning.length,
    },
  });
}

async function createIngredient(req, res) {
  const { nama_bahan, jumlah_stok = 0, satuan, stok_minimum = 0 } = req.body;
  if (!nama_bahan || !satuan) {
    return res.status(400).json({ message: "Nama bahan dan satuan wajib diisi." });
  }
  const [result] = await pool.query(
    "INSERT INTO inventaris (nama_bahan, jumlah_stok, satuan, stok_minimum) VALUES (?, ?, ?, ?)",
    [nama_bahan, jumlah_stok, satuan, stok_minimum]
  );
  res.status(201).json({ id_bahan: result.insertId });
}

async function updateIngredient(req, res) {
  const { nama_bahan, satuan, stok_minimum } = req.body;
  await pool.query(
    `UPDATE inventaris SET nama_bahan = COALESCE(?, nama_bahan),
      satuan = COALESCE(?, satuan), stok_minimum = COALESCE(?, stok_minimum)
     WHERE id_bahan = ?`,
    [nama_bahan ?? null, satuan ?? null, stok_minimum ?? null, req.params.id]
  );
  res.json({ message: "Bahan diperbarui." });
}

async function stockIn(req, res) {
  const { id_bahan, jumlah, catatan } = req.body;
  if (!id_bahan || !jumlah || Number(jumlah) <= 0) {
    return res.status(400).json({ message: "Bahan dan jumlah masuk wajib valid." });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      "UPDATE inventaris SET jumlah_stok = jumlah_stok + ? WHERE id_bahan = ?",
      [jumlah, id_bahan]
    );
    await conn.query(
      "INSERT INTO stok_masuk (id_bahan, jumlah, id_pengguna, catatan) VALUES (?, ?, ?, ?)",
      [id_bahan, jumlah, req.user.id_pengguna, catatan || null]
    );
    await conn.commit();
    res.status(201).json({ message: "Stok masuk tercatat." });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function usageTrend(req, res) {
  const days = Number(req.query.days || 7);
  const [rows] = await pool.query(
    `SELECT DATE(tanggal) AS tanggal, i.nama_bahan, SUM(p.jumlah) AS total
     FROM pemakaian_bahan p
     JOIN inventaris i ON i.id_bahan = p.id_bahan
     WHERE p.tanggal >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
     GROUP BY DATE(tanggal), i.id_bahan, i.nama_bahan
     ORDER BY tanggal`,
    [days]
  );
  res.json(rows);
}

module.exports = {
  listInventory,
  createIngredient,
  updateIngredient,
  stockIn,
  usageTrend,
};
