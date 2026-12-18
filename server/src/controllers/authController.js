const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

async function login(req, res) {
  const { nama_pengguna, kata_sandi } = req.body;
  if (!nama_pengguna || !kata_sandi) {
    return res.status(400).json({ message: "Nama pengguna dan kata sandi wajib diisi." });
  }

  const [rows] = await pool.query(
    "SELECT id_pengguna, nama_pengguna, kata_sandi, peran FROM pengguna WHERE nama_pengguna = ?",
    [nama_pengguna]
  );
  const user = rows[0];
  if (!user) {
    return res.status(401).json({ message: "Nama pengguna atau kata sandi salah." });
  }

  const ok = await bcrypt.compare(kata_sandi, user.kata_sandi);
  if (!ok) {
    return res.status(401).json({ message: "Nama pengguna atau kata sandi salah." });
  }

  const payload = {
    id_pengguna: user.id_pengguna,
    nama_pengguna: user.nama_pengguna,
    peran: user.peran,
  };
  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "12h",
  });

  res.json({ token, user: payload });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { login, me };
