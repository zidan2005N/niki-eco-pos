const pool = require("../config/db");
const { stockStatus } = require("../utils/stock");

async function summary(_req, res) {
  const [[today]] = await pool.query(
    `SELECT
       COALESCE(SUM(total_harga), 0) AS omzet,
       COUNT(*) AS jumlah
     FROM transaksi
     WHERE DATE(tanggal_transaksi) = CURDATE()`
  );

  const [trend] = await pool.query(
    `SELECT DATE(tanggal_transaksi) AS tanggal,
            SUM(total_harga) AS omzet,
            COUNT(*) AS jumlah
     FROM transaksi
     WHERE tanggal_transaksi >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY DATE(tanggal_transaksi)
     ORDER BY tanggal`
  );

  const [alerts] = await pool.query("SELECT * FROM inventaris");
  const thinning = alerts
    .map((r) => ({ ...r, status: stockStatus(r.jumlah_stok, r.stok_minimum) }))
    .filter((r) => r.status !== "Cukup");

  const [recent] = await pool.query(
    `SELECT t.id_transaksi, t.total_harga, t.metode_pembayaran, t.tanggal_transaksi,
            p.nama_pengguna,
            (SELECT GROUP_CONCAT(CONCAT(pr.nama_produk, ' x', it.jumlah) SEPARATOR ', ')
             FROM item_transaksi it JOIN produk pr ON pr.id_produk = it.id_produk
             WHERE it.id_transaksi = t.id_transaksi) AS ringkasan
     FROM transaksi t
     JOIN pengguna p ON p.id_pengguna = t.id_pengguna
     ORDER BY t.tanggal_transaksi DESC
     LIMIT 8`
  );

  res.json({
    omzet_hari_ini: Number(today.omzet),
    jumlah_transaksi: Number(today.jumlah),
    tren: trend,
    alert_stok: thinning,
    pesanan_terbaru: recent,
  });
}

module.exports = { summary };
