const pool = require("../config/db");

function dateFilter(range) {
  if (range === "minggu") {
    return "tanggal_transaksi >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)";
  }
  if (range === "bulan") {
    return "MONTH(tanggal_transaksi) = MONTH(CURDATE()) AND YEAR(tanggal_transaksi) = YEAR(CURDATE())";
  }
  return "DATE(tanggal_transaksi) = CURDATE()";
}

async function reports(req, res) {
  const range = req.query.range || "hari";
  const where = dateFilter(range);

  const [tren] = await pool.query(
    `SELECT DATE(tanggal_transaksi) AS tanggal,
            SUM(total_harga) AS omzet,
            COUNT(*) AS jumlah
     FROM transaksi
     WHERE ${where}
     GROUP BY DATE(tanggal_transaksi)
     ORDER BY tanggal`
  );

  const [[agg]] = await pool.query(
    `SELECT COALESCE(SUM(total_harga), 0) AS omzet,
            COUNT(*) AS jumlah,
            COALESCE(SUM(CASE WHEN metode_pembayaran = 'Cash' THEN total_harga ELSE 0 END), 0) AS cash,
            COALESCE(SUM(CASE WHEN metode_pembayaran = 'Transfer' THEN total_harga ELSE 0 END), 0) AS transfer,
            COALESCE(SUM(CASE WHEN metode_pembayaran = 'QRIS' THEN total_harga ELSE 0 END), 0) AS qris
     FROM transaksi WHERE ${where}`
  );

  const [kas] = await pool.query(
    `SELECT d.tanggal,
            COALESCE(k.saldo_awal, 0) AS saldo_awal,
            COALESCE(s.penjualan, 0) AS penjualan,
            COALESCE(s.cash, 0) AS penjualan_cash,
            COALESCE(k.saldo_awal, 0) + COALESCE(s.cash, 0) AS saldo_akhir
     FROM (
       SELECT DISTINCT DATE(tanggal_transaksi) AS tanggal FROM transaksi WHERE ${where}
       UNION SELECT CURDATE()
     ) d
     LEFT JOIN kas_harian k ON k.tanggal = d.tanggal
     LEFT JOIN (
       SELECT DATE(tanggal_transaksi) AS tanggal,
              SUM(total_harga) AS penjualan,
              SUM(CASE WHEN metode_pembayaran = 'Cash' THEN total_harga ELSE 0 END) AS cash
       FROM transaksi WHERE ${where}
       GROUP BY DATE(tanggal_transaksi)
     ) s ON s.tanggal = d.tanggal
     ORDER BY d.tanggal`
  );

  res.json({ range, tren, ringkasan: agg, rekonsiliasi: kas });
}

async function setOpeningBalance(req, res) {
  const { tanggal, saldo_awal, catatan } = req.body;
  const date = tanggal || new Date().toISOString().slice(0, 10);
  await pool.query(
    `INSERT INTO kas_harian (tanggal, saldo_awal, catatan)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE saldo_awal = VALUES(saldo_awal), catatan = VALUES(catatan)`,
    [date, saldo_awal || 0, catatan || null]
  );
  res.json({ message: "Saldo awal kas disimpan." });
}

async function csv(req, res) {
  const range = req.query.range || "hari";
  const where = dateFilter(range);
  const [rows] = await pool.query(
    `SELECT t.id_transaksi, t.tanggal_transaksi, p.nama_pengguna, t.metode_pembayaran,
            t.subtotal, t.total_harga
     FROM transaksi t JOIN pengguna p ON p.id_pengguna = t.id_pengguna
     WHERE ${where}
     ORDER BY t.tanggal_transaksi`
  );
  const header = "id_transaksi,tanggal,kasir,metode,subtotal,total_harga";
  const body = rows
    .map(
      (r) =>
        `${r.id_transaksi},${r.tanggal_transaksi},${r.nama_pengguna},${r.metode_pembayaran},${r.subtotal},${r.total_harga}`
    )
    .join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="laporan-niki-eco-${range}.csv"`
  );
  res.send(`${header}\n${body}\n`);
}

module.exports = { reports, setOpeningBalance, csv };
