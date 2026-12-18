const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const { neon } = require("@neondatabase/serverless");
const { openDb, closeDb, getDb, plain, plains, utcSql, wibDate, addDays, mondayOf, audit, performCheckout, orderDetail, recordStock, saveOpname, opnameDetail, listOpname, opnameSummary, stockStatus, dbPath } = require("./db");
const { OPEN_HOUR, CLOSE_HOUR, hourLabel, operatingHours } = require("./config/hours");
const { hashPassword, verifyPassword, assertPassword, temporaryPassword } = require("./password");

openDb();
const DUMMY_HASH = hashPassword(crypto.randomBytes(24).toString("hex"));

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));

let neonSql = null;
let neonSyncQueue = Promise.resolve();
function neonConnection() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!process.env.VERCEL || !url) return null;
  if (!neonSql) neonSql = neon(url);
  return neonSql;
}
function queueNeonSync(operation) {
  neonSyncQueue = neonSyncQueue.then(operation, operation);
  return neonSyncQueue;
}
async function uploadDatabaseSnapshot() {
  const sql = neonConnection();
  if (!sql) return;
  closeDb();
  if (!fs.existsSync(dbPath)) return;
  await sql`CREATE TABLE IF NOT EXISTS niki_app_snapshot (id INTEGER PRIMARY KEY, sqlite_base64 TEXT NOT NULL, updated_at TEXT NOT NULL)`;
  const base64 = fs.readFileSync(dbPath).toString("base64");
  await sql`INSERT INTO niki_app_snapshot (id, sqlite_base64, updated_at)
            VALUES (1, ${base64}, ${new Date().toISOString()})
            ON CONFLICT (id) DO UPDATE SET sqlite_base64 = EXCLUDED.sqlite_base64, updated_at = EXCLUDED.updated_at`;
  openDb();
}
async function downloadDatabaseSnapshot() {
  const sql = neonConnection();
  if (!sql) return;
  await sql`CREATE TABLE IF NOT EXISTS niki_app_snapshot (id INTEGER PRIMARY KEY, sqlite_base64 TEXT NOT NULL, updated_at TEXT NOT NULL)`;
  const rows = await sql`SELECT sqlite_base64 FROM niki_app_snapshot WHERE id = 1`;
  if (!rows.length) {
    await uploadDatabaseSnapshot();
    return;
  }
  closeDb();
  fs.mkdirSync(require("path").dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, Buffer.from(rows[0].sqlite_base64, "base64"));
  fs.rmSync(`${dbPath}-wal`, { force: true });
  fs.rmSync(`${dbPath}-shm`, { force: true });
  openDb();
}
app.use("/api", (req, res, next) => {
  queueNeonSync(async () => {
    await downloadDatabaseSnapshot();
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      res.once("finish", () => {
        queueNeonSync(uploadDatabaseSnapshot).catch(() => {});
      });
    }
  }).then(() => next()).catch(() => next());
});
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Request-Id", crypto.randomBytes(8).toString("hex"));
  next();
});

const IDLE_MS = 30 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
  "https://niki-eco-pos.vercel.app",
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.CLIENT_ORIGIN ? [process.env.CLIENT_ORIGIN] : []),
]);

function fail(res, status, code, message) {
  res.status(status).json({ error: { code, message }, requestId: res.getHeader("X-Request-Id") });
}

function ok(res, data, meta) {
  res.json({ data, ...(meta ? { meta } : {}) });
}

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function setSessionCookie(res, token) {
  const bits = [`sid=${encodeURIComponent(token)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${12 * 60 * 60}`];
  if (process.env.VERCEL) bits.push("Secure");
  res.setHeader("Set-Cookie", bits.join("; "));
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", "sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
}

function loadUser(req) {
  const token = readCookie(req, "sid");
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [payloadPart, expiresPart, signature] = parts;
  const secret = process.env.JWT_SECRET || "niki-eco-pos-vercel-session-secret";
  const expected = crypto.createHmac("sha256", secret).update(`${payloadPart}.${expiresPart}`).digest("base64url");
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  if (Number(expiresPart) <= Date.now()) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const user = plain(getDb().prepare("SELECT * FROM pengguna WHERE id_pengguna = ? AND aktif = 1").get(payload.id));
  if (!user) return null;
  const session = { csrf: payload.csrf };
  return { user, session, tokenId: payload.id };
}

function authenticate(req, res, next) {
  const auth = loadUser(req);
  if (!auth) return fail(res, 401, "UNAUTHENTICATED", "Sesi tidak valid. Silakan masuk kembali.");
  req.auth = auth;
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth.user.peran)) {
      audit(req.auth.user.id_pengguna, "AKSES_DITOLAK", req.path, null, { peran: req.auth.user.peran }, req);
      return fail(res, 403, "FORBIDDEN", "Anda tidak memiliki akses.");
    }
    next();
  };
}

function requireCsrf(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) return fail(res, 403, "BAD_ORIGIN", "Permintaan ditolak.");
  const header = req.headers["x-csrf-token"];
  if (!header || header !== req.auth.session.csrf) return fail(res, 403, "CSRF", "Token keamanan tidak valid. Muat ulang halaman.");
  next();
}

function publicUser(user) {
  return {
    id_pengguna: user.id_pengguna,
    nama_pengguna: user.nama_pengguna,
    nama_lengkap: user.nama_lengkap,
    email: user.email,
    peran: user.peran,
    aktif: Boolean(user.aktif),
    wajib_ganti_sandi: Boolean(user.wajib_ganti_sandi),
  };
}

function createSession(user, req) {
  const csrf = crypto.randomBytes(24).toString("hex");
  const expires = Date.now() + 12 * 60 * 60 * 1000;
  const payloadPart = Buffer.from(JSON.stringify({ id: user.id_pengguna, csrf })).toString("base64url");
  const secret = process.env.JWT_SECRET || "niki-eco-pos-vercel-session-secret";
  const expiresPart = String(expires);
  const signature = crypto.createHmac("sha256", secret).update(`${payloadPart}.${expiresPart}`).digest("base64url");
  const token = `${payloadPart}.${expiresPart}.${signature}`;
  return { token, csrf };
}

function revokeAll(userId) {
  getDb().prepare("UPDATE sesi SET dicabut_pada = ? WHERE id_pengguna = ? AND dicabut_pada IS NULL").run(utcSql(), userId);
}

function dateRange(query) {
  const today = wibDate();
  if (query.from && query.to) return { from: String(query.from), to: String(query.to) };
  if (query.period === "week") return { from: mondayOf(today), to: today };
  if (query.period === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: today, to: today };
}

function wibExpr() {
  return "date(tanggal_transaksi, '+7 hours')";
}

app.get("/api/v1/healthz", (_req, res) => {
  ok(res, { status: "ok", layanan: "niki-eco-pos" });
});

app.post("/api/v1/auth/login", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!username || !password) return fail(res, 400, "VALIDATION", "Username dan kata sandi wajib diisi.");
  const database = getDb();
  const user = plain(
    database.prepare("SELECT * FROM pengguna WHERE nama_pengguna = ? OR email = ?").get(username, username)
  );
  const locked = user?.terkunci_sampai && new Date(user.terkunci_sampai.replace(" ", "T") + "Z").getTime() > Date.now();
  const match = verifyPassword(password, user ? user.kata_sandi : DUMMY_HASH);
  database.prepare("INSERT INTO percobaan_login (kunci, waktu, berhasil) VALUES (?, ?, ?)").run(req.ip || "", utcSql(), match && user && user.aktif && !locked ? 1 : 0);
  if (!user || !user.aktif || !match || locked) {
    if (user && !locked) {
      const fails = user.gagal_login + 1;
      const until = fails >= 5 ? utcSql(new Date(Date.now() + LOCK_MS)) : null;
      database.prepare("UPDATE pengguna SET gagal_login = ?, terkunci_sampai = ? WHERE id_pengguna = ?").run(fails, until, user.id_pengguna);
    }
    audit(user?.id_pengguna ?? null, "LOGIN_GAGAL", "pengguna", user?.id_pengguna, null, req);
    return fail(res, 401, "INVALID_LOGIN", "Username atau password salah.");
  }
  database.prepare("UPDATE pengguna SET gagal_login = 0, terkunci_sampai = NULL, terakhir_login = ? WHERE id_pengguna = ?").run(utcSql(), user.id_pengguna);
  const session = createSession(user, req);
  setSessionCookie(res, session.token);
  audit(user.id_pengguna, "LOGIN", "pengguna", user.id_pengguna, null, req);
  ok(res, { user: publicUser(user), csrf: session.csrf });
});

app.post("/api/v1/auth/logout", authenticate, requireCsrf, (req, res) => {
  getDb().prepare("UPDATE sesi SET dicabut_pada = ? WHERE id_sesi = ?").run(utcSql(), req.auth.tokenId);
  clearSessionCookie(res);
  audit(req.auth.user.id_pengguna, "LOGOUT", "pengguna", req.auth.user.id_pengguna, null, req);
  ok(res, { ok: true });
});

app.get("/api/v1/auth/me", authenticate, (req, res) => {
  ok(res, { user: publicUser(req.auth.user), csrf: req.auth.session.csrf });
});

app.get("/api/v1/auth/csrf", authenticate, (req, res) => {
  ok(res, { csrf: req.auth.session.csrf });
});

app.post("/api/v1/auth/change-password", authenticate, requireCsrf, (req, res) => {
  const current = String(req.body?.sandi_lama || "");
  const next = String(req.body?.sandi_baru || "");
  const message = assertPassword(next, req.auth.user.nama_pengguna);
  if (message) return fail(res, 400, "VALIDATION", message);
  if (!verifyPassword(current, req.auth.user.kata_sandi)) return fail(res, 400, "VALIDATION", "Kata sandi lama salah.");
  getDb().prepare("UPDATE pengguna SET kata_sandi = ?, wajib_ganti_sandi = 0, diubah_pada = ? WHERE id_pengguna = ?").run(hashPassword(next), utcSql(), req.auth.user.id_pengguna);
  getDb().prepare("UPDATE sesi SET dicabut_pada = ? WHERE id_pengguna = ? AND id_sesi != ? AND dicabut_pada IS NULL").run(utcSql(), req.auth.user.id_pengguna, req.auth.tokenId);
  audit(req.auth.user.id_pengguna, "GANTI_SANDI", "pengguna", req.auth.user.id_pengguna, null, req);
  ok(res, { ok: true });
});

app.get("/api/v1/pos/menu", authenticate, authorize("KASIR", "PEMILIK"), (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const kategori = String(req.query.kategori || "");
  let rows = plains(
    getDb()
      .prepare(
        `SELECT p.id_produk, p.nama_produk, p.sku, p.kategori, p.harga, p.deskripsi, p.emoji, p.tersedia, p.satuan,
                i.jumlah_stok, i.stok_minimum
         FROM produk p JOIN inventaris i ON i.id_produk = p.id_produk
         WHERE p.dihapus_pada IS NULL AND p.tersedia = 1
         ORDER BY p.kategori, p.nama_produk`
      )
      .all()
  );
  if (kategori && kategori !== "Semua") rows = rows.filter((row) => row.kategori === kategori);
  if (q) rows = rows.filter((row) => row.nama_produk.toLowerCase().includes(q));
  ok(res, rows.map((row) => ({ ...row, habis: row.jumlah_stok <= 0, status_stok: stockStatus(row.jumlah_stok, row.stok_minimum) })));
});

app.post("/api/v1/orders", authenticate, authorize("KASIR", "PEMILIK"), requireCsrf, (req, res) => {
  const key = String(req.headers["idempotency-key"] || "");
  if (!/^[A-Za-z0-9-]{8,80}$/.test(key)) return fail(res, 400, "VALIDATION", "Header Idempotency-Key wajib diisi.");
  try {
    const result = performCheckout(req.auth.user, req.body || {}, key);
    audit(req.auth.user.id_pengguna, "CHECKOUT", "transaksi", result.id_transaksi, { no: result.no_transaksi }, req);
    ok(res, result);
  } catch (error) {
    fail(res, error.status || 500, error.code || "CHECKOUT_FAILED", error.status ? error.message : "Transaksi gagal disimpan.");
  }
});

app.get("/api/v1/orders", authenticate, authorize("KASIR", "PEMILIK"), (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
  const status = String(req.query.status || "");
  const where = status ? "WHERE status_pesanan = ?" : "";
  const params = status ? [status] : [];
  const total = Number(getDb().prepare(`SELECT COUNT(*) AS n FROM transaksi ${where}`).get(...params).n);
  const rows = plains(
    getDb()
      .prepare(`SELECT * FROM transaksi ${where} ORDER BY tanggal_transaksi DESC, id_transaksi DESC LIMIT ? OFFSET ?`)
      .all(...params, pageSize, (page - 1) * pageSize)
  );
  const withItems = rows.map((row) => ({
    ...row,
    items: plains(getDb().prepare("SELECT nama_produk_snapshot, jumlah FROM item_transaksi WHERE id_transaksi = ?").all(row.id_transaksi)),
  }));
  ok(res, withItems, { page, pageSize, total });
});

app.get("/api/v1/orders/:id", authenticate, authorize("KASIR", "PEMILIK"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return fail(res, 400, "VALIDATION", "ID tidak valid.");
  const order = orderDetail(id);
  if (!order) return fail(res, 404, "NOT_FOUND", "Pesanan tidak ditemukan.");
  ok(res, order);
});

app.patch("/api/v1/orders/:id/status", authenticate, authorize("KASIR", "PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  if (req.body?.status_pesanan !== "SELESAI") return fail(res, 400, "VALIDATION", "Status hanya bisa diubah menjadi Selesai.");
  const order = plain(getDb().prepare("SELECT * FROM transaksi WHERE id_transaksi = ?").get(id));
  if (!order) return fail(res, 404, "NOT_FOUND", "Pesanan tidak ditemukan.");
  getDb().prepare("UPDATE transaksi SET status_pesanan = 'SELESAI' WHERE id_transaksi = ?").run(id);
  audit(req.auth.user.id_pengguna, "SELESAI_PESANAN", "transaksi", id, null, req);
  ok(res, orderDetail(id));
});

app.get("/api/v1/dashboard/summary", authenticate, authorize("PEMILIK"), (req, res) => {
  const today = wibDate();
  const yesterday = addDays(today, -1);
  const database = getDb();
  const sumOn = (day) =>
    Number(
      database
        .prepare(`SELECT COALESCE(SUM(total_harga), 0) AS n FROM transaksi WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} = ?`)
        .get(day).n
    );
  const countOn = (day) =>
    Number(
      database
        .prepare(`SELECT COUNT(*) AS n FROM transaksi WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} = ?`)
        .get(day).n
    );
  const omzet = sumOn(today);
  const omzetKemarin = sumOn(yesterday);
  const jumlah = countOn(today);
  const target = Number(database.prepare("SELECT nilai FROM pengaturan WHERE kunci = 'target_pesanan_harian'").get().nilai);
  const persen = omzetKemarin === 0 ? (omzet > 0 ? 100 : 0) : Math.round(((omzet - omzetKemarin) / omzetKemarin) * 100);
  ok(res, { tanggal: today, omzet, omzet_kemarin: omzetKemarin, persen_vs_kemarin: persen, jumlah_transaksi: jumlah, target });
});

app.get("/api/v1/dashboard/sales-trend", authenticate, authorize("PEMILIK"), (req, res) => {
  const today = wibDate();
  const range = req.query.range === "monthly" ? "monthly" : "weekly";
  const start = range === "monthly" ? `${today.slice(0, 8)}01` : mondayOf(today);
  const end = range === "monthly" ? today : addDays(mondayOf(today), 6);
  const rows = plains(
    getDb()
      .prepare(
        `SELECT ${wibExpr()} AS hari, COALESCE(SUM(total_harga), 0) AS total, COUNT(*) AS jumlah
         FROM transaksi WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} BETWEEN ? AND ?
         GROUP BY hari`
      )
      .all(start, end > today && range === "monthly" ? today : end)
  );
  const map = new Map(rows.map((row) => [row.hari, row]));
  const points = [];
  for (let cursor = start; cursor <= (range === "monthly" ? today : end); cursor = addDays(cursor, 1)) {
    const row = map.get(cursor);
    points.push({ hari: cursor, total: row ? Number(row.total) : 0, jumlah: row ? Number(row.jumlah) : 0 });
  }
  ok(res, points);
});

app.get("/api/v1/dashboard/low-stock", authenticate, authorize("PEMILIK"), (_req, res) => {
  ok(res, lowStock());
});

app.get("/api/v1/dashboard/recent-orders", authenticate, authorize("PEMILIK"), (_req, res) => {
  const rows = plains(getDb().prepare("SELECT * FROM transaksi ORDER BY tanggal_transaksi DESC LIMIT 6").all());
  ok(
    res,
    rows.map((row) => ({
      ...row,
      items: plains(getDb().prepare("SELECT nama_produk_snapshot, jumlah FROM item_transaksi WHERE id_transaksi = ?").all(row.id_transaksi)),
    }))
  );
});

function lowStock() {
  return plains(
    getDb()
      .prepare(
        `SELECT p.id_produk, p.nama_produk, p.emoji, i.jumlah_stok, i.stok_minimum, i.satuan
         FROM produk p JOIN inventaris i ON i.id_produk = p.id_produk
         WHERE p.dihapus_pada IS NULL AND i.jumlah_stok <= i.stok_minimum
         ORDER BY i.jumlah_stok ASC, p.nama_produk`
      )
      .all()
  ).map((row) => ({ ...row, status_stok: stockStatus(row.jumlah_stok, row.stok_minimum) }));
}

function parsePositiveInt(value) {
  if (typeof value === "number") return Number.isInteger(value) && value > 0 ? value : null;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value.trim())) return null;
  return Number(value.trim());
}

app.get("/api/v1/products", authenticate, authorize("PEMILIK"), (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 10));
  const q = String(req.query.q || "").trim().toLowerCase();
  const kategori = String(req.query.kategori || "");
  let rows = plains(
    getDb()
      .prepare(
        `SELECT p.*, i.jumlah_stok, i.stok_minimum, i.satuan AS satuan_stok
         FROM produk p JOIN inventaris i ON i.id_produk = p.id_produk
         WHERE p.dihapus_pada IS NULL
         ORDER BY p.nama_produk`
      )
      .all()
  );
  if (kategori && kategori !== "Semua") rows = rows.filter((row) => row.kategori === kategori);
  if (q) rows = rows.filter((row) => row.nama_produk.toLowerCase().includes(q) || row.sku.toLowerCase().includes(q));
  const total = rows.length;
  const slice = rows.slice((page - 1) * pageSize, page * pageSize);
  const aktif = rows.filter((row) => row.tersedia).length;
  const habis = rows.filter((row) => !row.tersedia || row.jumlah_stok <= 0).length;
  ok(res, slice, { page, pageSize, total, aktif, habis });
});

app.post("/api/v1/products", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const body = req.body || {};
  const nama = String(body.nama_produk || "").trim();
  const kategori = String(body.kategori || "").trim();
  const harga = Number(body.harga);
  const stokAwal = Number(body.stok_awal);
  const stokMin = Number(body.stok_minimum);
  const satuan = String(body.satuan || "porsi").trim().slice(0, 20) || "porsi";
  const deskripsi = String(body.deskripsi || "").trim().slice(0, 200);
  const url = String(body.url_foto || "").trim();
  if (nama.length < 2 || nama.length > 80 || kategori.length < 2) return fail(res, 400, "VALIDATION", "Nama dan kategori wajib diisi.");
  if (!Number.isInteger(harga) || harga < 0) return fail(res, 400, "VALIDATION", "Harga harus bilangan bulat rupiah.");
  if (!Number.isInteger(stokAwal) || stokAwal < 0 || !Number.isInteger(stokMin) || stokMin < 0) {
    return fail(res, 400, "VALIDATION", "Format angka tidak valid!");
  }
  if (url && !url.startsWith("https://")) return fail(res, 400, "VALIDATION", "URL foto harus diawali https://");
  let modal = null;
  if (body.harga_modal !== "" && body.harga_modal != null) {
    modal = Number(body.harga_modal);
    if (!Number.isInteger(modal) || modal < 0) return fail(res, 400, "VALIDATION", "Harga modal harus bilangan bulat rupiah.");
  }
  const dup = getDb().prepare("SELECT id_produk FROM produk WHERE nama_produk = ? AND kategori = ? AND dihapus_pada IS NULL").get(nama, kategori);
  if (dup) return fail(res, 409, "DUPLICATE", "Nama menu sudah ada pada kategori yang sama.");
  const skuRow = getDb().prepare("SELECT sku FROM produk ORDER BY id_produk DESC LIMIT 1").get();
  const next = skuRow ? Number(String(skuRow.sku).replace(/\D/g, "")) + 1 : 1;
  const sku = `NK-${String(next).padStart(3, "0")}`;
  const now = utcSql();
  const database = getDb();
  database.exec("BEGIN IMMEDIATE");
  try {
    const info = database
      .prepare(
        `INSERT INTO produk (nama_produk, sku, kategori, harga, harga_modal, url_foto, deskripsi, satuan, tersedia, dibuat_pada)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(nama, sku, kategori, harga, modal, url || null, deskripsi, satuan, now);
    const id = Number(info.lastInsertRowid);
    database.prepare("INSERT INTO inventaris (id_produk, jumlah_stok, satuan, stok_minimum, diubah_pada) VALUES (?, ?, ?, ?, ?)").run(id, stokAwal, satuan, stokMin, now);
    if (stokAwal > 0) {
      database
        .prepare(
          `INSERT INTO pergerakan_stok (id_produk, tipe, jumlah, stok_sebelum, stok_sesudah, id_pengguna, catatan, dibuat_pada)
           VALUES (?, 'STOK_MASUK', ?, 0, ?, ?, 'Stok awal', ?)`
        )
        .run(id, stokAwal, stokAwal, req.auth.user.id_pengguna, now);
    }
    database.exec("COMMIT");
    audit(req.auth.user.id_pengguna, "TAMBAH_PRODUK", "produk", id, { nama }, req);
    ok(res, { id_produk: id, sku });
  } catch (error) {
    database.exec("ROLLBACK");
    fail(res, 400, "VALIDATION", "Produk gagal disimpan.");
  }
});

app.patch("/api/v1/products/:id", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const current = plain(getDb().prepare("SELECT * FROM produk WHERE id_produk = ? AND dihapus_pada IS NULL").get(id));
  if (!current) return fail(res, 404, "NOT_FOUND", "Produk tidak ditemukan.");
  const nama = String(req.body?.nama_produk ?? current.nama_produk).trim();
  const kategori = String(req.body?.kategori ?? current.kategori).trim();
  const harga = Number(req.body?.harga ?? current.harga);
  const deskripsi = String(req.body?.deskripsi ?? current.deskripsi ?? "").slice(0, 200);
  const satuan = String(req.body?.satuan ?? current.satuan).slice(0, 20);
  if (!Number.isInteger(harga) || harga < 0) return fail(res, 400, "VALIDATION", "Harga harus bilangan bulat rupiah.");
  let modal = current.harga_modal;
  if (Object.prototype.hasOwnProperty.call(req.body || {}, "harga_modal")) {
    if (req.body.harga_modal === "" || req.body.harga_modal == null) modal = null;
    else {
      modal = Number(req.body.harga_modal);
      if (!Number.isInteger(modal) || modal < 0) return fail(res, 400, "VALIDATION", "Harga modal harus bilangan bulat rupiah.");
    }
  }
  getDb()
    .prepare("UPDATE produk SET nama_produk = ?, kategori = ?, harga = ?, harga_modal = ?, deskripsi = ?, satuan = ? WHERE id_produk = ?")
    .run(nama, kategori, harga, modal, deskripsi, satuan, id);
  if (satuan) getDb().prepare("UPDATE inventaris SET satuan = ?, diubah_pada = ? WHERE id_produk = ?").run(satuan, utcSql(), id);
  audit(req.auth.user.id_pengguna, "UBAH_PRODUK", "produk", id, { nama }, req);
  ok(res, { ok: true });
});

app.patch("/api/v1/products/:id/availability", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const tersedia = req.body?.tersedia ? 1 : 0;
  const info = getDb().prepare("UPDATE produk SET tersedia = ? WHERE id_produk = ? AND dihapus_pada IS NULL").run(tersedia, id);
  if (!info.changes) return fail(res, 404, "NOT_FOUND", "Produk tidak ditemukan.");
  audit(req.auth.user.id_pengguna, "UBAH_KETERSEDIAAN", "produk", id, { tersedia }, req);
  ok(res, { tersedia: Boolean(tersedia) });
});

app.delete("/api/v1/products/:id", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const info = getDb().prepare("UPDATE produk SET dihapus_pada = ?, tersedia = 0 WHERE id_produk = ? AND dihapus_pada IS NULL").run(utcSql(), id);
  if (!info.changes) return fail(res, 404, "NOT_FOUND", "Produk tidak ditemukan.");
  audit(req.auth.user.id_pengguna, "HAPUS_PRODUK", "produk", id, null, req);
  ok(res, { ok: true });
});

app.get("/api/v1/inventory", authenticate, authorize("PEMILIK"), (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  let rows = plains(
    getDb()
      .prepare(
        `SELECT p.id_produk, p.nama_produk, p.emoji, p.kategori, i.jumlah_stok, i.satuan, i.stok_minimum
         FROM produk p JOIN inventaris i ON i.id_produk = p.id_produk
         WHERE p.dihapus_pada IS NULL ORDER BY p.nama_produk`
      )
      .all()
  ).map((row) => ({ ...row, status_stok: stockStatus(row.jumlah_stok, row.stok_minimum) }));
  if (q) rows = rows.filter((row) => row.nama_produk.toLowerCase().includes(q));
  const menipis = rows.filter((row) => row.status_stok !== "Cukup").length;
  ok(res, rows, { total: rows.length, menipis });
});

app.get("/api/v1/inventory/low-stock", authenticate, authorize("PEMILIK"), (_req, res) => {
  ok(res, lowStock());
});

app.get("/api/v1/inventory/opname", authenticate, authorize("PEMILIK"), (_req, res) => {
  ok(res, listOpname());
});

app.get("/api/v1/inventory/opname/:id", authenticate, authorize("PEMILIK"), (req, res) => {
  const detail = opnameDetail(Number(req.params.id));
  if (!detail) return fail(res, 404, "NOT_FOUND", "Opname tidak ditemukan.");
  ok(res, detail);
});

app.post("/api/v1/inventory/opname", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  try {
    const result = saveOpname(req.auth.user, req.body || {});
    audit(req.auth.user.id_pengguna, "STOK_OPNAME", "stock_opname", result.id, { kurang: result.kurang, lebih: result.lebih }, req);
    ok(res, result);
  } catch (error) {
    fail(res, error.status || 500, error.code || "SERVER", error.status ? error.message : "Opname gagal disimpan.");
  }
});

app.get("/api/v1/inventory/top-products", authenticate, authorize("PEMILIK"), (_req, res) => {
  const today = wibDate();
  const start = mondayOf(today);
  const rows = plains(
    getDb()
      .prepare(
        `SELECT it.nama_produk_snapshot AS nama, SUM(it.jumlah) AS jumlah
         FROM item_transaksi it JOIN transaksi t ON t.id_transaksi = it.id_transaksi
         WHERE t.status_pembayaran = 'LUNAS' AND date(t.tanggal_transaksi, '+7 hours') BETWEEN ? AND ?
         GROUP BY it.nama_produk_snapshot ORDER BY jumlah DESC LIMIT 6`
      )
      .all(start, today)
  );
  ok(res, rows);
});

app.post("/api/v1/inventory/:productId/stock-in", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.productId);
  const qty = parsePositiveInt(req.body?.jumlah);
  if (!qty) return fail(res, 400, "VALIDATION", "Format angka tidak valid!");
  const database = getDb();
  database.exec("BEGIN IMMEDIATE");
  try {
    const row = plain(database.prepare("SELECT * FROM inventaris WHERE id_produk = ?").get(id));
    const produk = plain(database.prepare("SELECT nama_produk, dihapus_pada FROM produk WHERE id_produk = ?").get(id));
    if (!row || !produk || produk.dihapus_pada) {
      database.exec("ROLLBACK");
      return fail(res, 404, "NOT_FOUND", "Menu tidak ditemukan.");
    }
    const after = row.jumlah_stok + qty;
    const now = utcSql();
    database.prepare("UPDATE inventaris SET jumlah_stok = ?, diubah_pada = ? WHERE id_produk = ?").run(after, now, id);
    recordStock(database, {
      produkId: id,
      tipePergerakan: "STOK_MASUK",
      tipeMovement: "masuk",
      qty,
      before: row.jumlah_stok,
      after,
      userId: req.auth.user.id_pengguna,
      catatan: "Stok masuk",
      referensi: `stok-masuk:${id}`,
      waktu: now,
    });
    database.exec("COMMIT");
    audit(req.auth.user.id_pengguna, "STOK_MASUK", "inventaris", id, { qty }, req);
    ok(res, { jumlah_stok: after });
  } catch (error) {
    database.exec("ROLLBACK");
    fail(res, 500, "SERVER", "Stok gagal disimpan.");
  }
});

app.patch("/api/v1/inventory/:productId", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.productId);
  const alasan = String(req.body?.alasan || "").trim();
  if (alasan.length < 3) return fail(res, 400, "VALIDATION", "Alasan penyesuaian wajib diisi.");
  const jumlah = Number(req.body?.jumlah_stok);
  const minimum = req.body?.stok_minimum == null ? null : Number(req.body.stok_minimum);
  if (!Number.isInteger(jumlah) || jumlah < 0) return fail(res, 400, "VALIDATION", "Format angka tidak valid!");
  if (minimum != null && (!Number.isInteger(minimum) || minimum < 0)) return fail(res, 400, "VALIDATION", "Format angka tidak valid!");
  const database = getDb();
  const row = plain(database.prepare("SELECT * FROM inventaris WHERE id_produk = ?").get(id));
  if (!row) return fail(res, 404, "NOT_FOUND", "Menu tidak ditemukan.");
  const now = utcSql();
  database.prepare("UPDATE inventaris SET jumlah_stok = ?, stok_minimum = ?, diubah_pada = ? WHERE id_produk = ?").run(jumlah, minimum ?? row.stok_minimum, now, id);
  const delta = jumlah - row.jumlah_stok;
  if (delta !== 0) {
    recordStock(database, {
      produkId: id,
      tipePergerakan: "PENYESUAIAN",
      tipeMovement: "penyesuaian_opname",
      qty: delta,
      before: row.jumlah_stok,
      after: jumlah,
      userId: req.auth.user.id_pengguna,
      catatan: alasan.slice(0, 200),
      referensi: `koreksi:${id}`,
      waktu: now,
    });
  }
  audit(req.auth.user.id_pengguna, "PENYESUAIAN_STOK", "inventaris", id, { jumlah, alasan }, req);
  ok(res, { jumlah_stok: jumlah, status_stok: stockStatus(jumlah, minimum ?? row.stok_minimum) });
});

app.get("/api/v1/inventory/movements", authenticate, authorize("PEMILIK"), (req, res) => {
  const id = Number(req.query.productId || 0);
  const rows = plains(
    getDb()
      .prepare(
        `SELECT m.*, u.nama_lengkap, p.nama_produk
         FROM pergerakan_stok m
         JOIN pengguna u ON u.id_pengguna = m.id_pengguna
         JOIN produk p ON p.id_produk = m.id_produk
         WHERE (? = 0 OR m.id_produk = ?)
         ORDER BY m.dibuat_pada DESC LIMIT 50`
      )
      .all(id, id)
  );
  ok(res, rows);
});

app.get("/api/v1/reports/summary", authenticate, authorize("PEMILIK"), (req, res) => {
  const { from, to } = dateRange(req.query);
  const database = getDb();
  const header = plain(
    database
      .prepare(
        `SELECT COALESCE(SUM(total_harga), 0) AS penjualan, COUNT(*) AS pesanan,
                COALESCE(SUM(CASE WHEN metode_pembayaran = 'TUNAI' THEN total_harga ELSE 0 END), 0) AS tunai
         FROM transaksi WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} BETWEEN ? AND ?`
      )
      .get(from, to)
  );
  const top = plain(
    database
      .prepare(
        `SELECT it.nama_produk_snapshot AS nama, SUM(it.jumlah) AS jumlah
         FROM item_transaksi it JOIN transaksi t ON t.id_transaksi = it.id_transaksi
         WHERE t.status_pembayaran = 'LUNAS' AND date(t.tanggal_transaksi, '+7 hours') BETWEEN ? AND ?
         GROUP BY it.nama_produk_snapshot ORDER BY jumlah DESC LIMIT 1`
      )
      .get(from, to)
  );
  const profit = plain(
    database
      .prepare(
        `SELECT COALESCE(SUM((it.harga_saat_transaksi - p.harga_modal) * it.jumlah), 0) AS laba,
                SUM(CASE WHEN p.harga_modal IS NULL THEN 1 ELSE 0 END) AS tanpa_modal
         FROM item_transaksi it
         JOIN transaksi t ON t.id_transaksi = it.id_transaksi
         JOIN produk p ON p.id_produk = it.id_produk
         WHERE t.status_pembayaran = 'LUNAS' AND date(t.tanggal_transaksi, '+7 hours') BETWEEN ? AND ?`
      )
      .get(from, to)
  );
  const startMs = new Date(`${from}T00:00:00+07:00`).getTime();
  const endMs = Math.min(Date.now(), new Date(`${to}T23:59:59+07:00`).getTime());
  const hours = Math.max(1, (endMs - startMs) / 3600000);
  ok(res, {
    from,
    to,
    total_penjualan: Number(header.penjualan),
    total_pesanan: Number(header.pesanan),
    rata_per_jam: Number(header.pesanan) / hours,
    kas_masuk: Number(header.tunai),
    persen_tunai: Number(header.penjualan) === 0 ? 0 : Math.round((Number(header.tunai) / Number(header.penjualan)) * 100),
    menu_terlaris: top ? { nama: top.nama, jumlah: Number(top.jumlah) } : null,
    laba_kotor: profit && Number(profit.tanpa_modal) === 0 && Number(header.pesanan) > 0 ? Number(profit.laba) : null,
    ...opnameSummary(from, to),
  });
});

app.get("/api/v1/reports/sales-trend", authenticate, authorize("PEMILIK"), (req, res) => {
  const { from, to } = dateRange(req.query);
  const span = req.query.period === "today" || (from === to) ? "today" : req.query.period === "month" ? "month" : "week";
  if (span === "today") {
    const rows = plains(
      getDb()
        .prepare(
          `SELECT CAST(strftime('%H', tanggal_transaksi, '+7 hours') AS INTEGER) AS jam, SUM(total_harga) AS total
           FROM transaksi WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} = ?
           GROUP BY jam`
        )
        .all(from)
    );
    const map = new Map(rows.map((row) => [Number(row.jam), Number(row.total)]));
    const points = operatingHours().map((hour) => ({ label: hourLabel(hour), total: map.get(hour) || 0 }));
    return ok(res, points, { keterangan: `Jam operasional ${hourLabel(OPEN_HOUR)}–${hourLabel(CLOSE_HOUR)} WIB. Jam tanpa transaksi bernilai 0.` });
  }
  const start = span === "month" ? from : mondayOf(to);
  const end = span === "month" ? to : addDays(mondayOf(to), 6);
  const rows = plains(
    getDb()
      .prepare(
        `SELECT ${wibExpr()} AS hari, SUM(total_harga) AS total FROM transaksi
         WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} BETWEEN ? AND ? GROUP BY hari`
      )
      .all(start, span === "month" ? end : end)
  );
  const map = new Map(rows.map((row) => [row.hari, Number(row.total)]));
  const names = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const points = [];
  const last = span === "month" ? end : end;
  for (let cursor = start; cursor <= last; cursor = addDays(cursor, 1)) {
    const day = new Date(`${cursor}T12:00:00+07:00`).getUTCDay();
    points.push({ label: span === "month" ? cursor.slice(8) : names[day] === "Min" ? "Minggu" : ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][day], total: map.get(cursor) || 0, hari: cursor });
  }
  ok(res, points);
});

app.get("/api/v1/reports/transactions", authenticate, authorize("PEMILIK"), (req, res) => {
  const { from, to } = dateRange(req.query);
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 8));
  const database = getDb();
  const total = Number(
    database.prepare(`SELECT COUNT(*) AS n FROM transaksi WHERE status_pembayaran = 'LUNAS' AND ${wibExpr()} BETWEEN ? AND ?`).get(from, to).n
  );
  const rows = plains(
    database
      .prepare(
        `SELECT t.*, u.nama_lengkap AS kasir FROM transaksi t JOIN pengguna u ON u.id_pengguna = t.id_pengguna
         WHERE t.status_pembayaran = 'LUNAS' AND date(t.tanggal_transaksi, '+7 hours') BETWEEN ? AND ?
         ORDER BY t.tanggal_transaksi DESC LIMIT ? OFFSET ?`
      )
      .all(from, to, pageSize, (page - 1) * pageSize)
  );
  ok(
    res,
    rows.map((row) => ({
      ...row,
      items: plains(database.prepare("SELECT nama_produk_snapshot, jumlah FROM item_transaksi WHERE id_transaksi = ?").all(row.id_transaksi)),
    })),
    { page, pageSize, total, from, to }
  );
});

function reconciliation(date, userId) {
  const database = getDb();
  const ymd = date || wibDate();
  let row = plain(database.prepare("SELECT * FROM rekonsiliasi_kas WHERE tanggal = ?").get(ymd));
  if (!row) {
    database.prepare("INSERT INTO rekonsiliasi_kas (tanggal, saldo_awal, diubah_pada) VALUES (?, 0, ?)").run(ymd, utcSql());
    row = plain(database.prepare("SELECT * FROM rekonsiliasi_kas WHERE tanggal = ?").get(ymd));
  }
  const tunai = Number(
    database
      .prepare(
        `SELECT COALESCE(SUM(total_harga), 0) AS n FROM transaksi
         WHERE status_pembayaran = 'LUNAS' AND metode_pembayaran = 'TUNAI' AND ${wibExpr()} = ?`
      )
      .get(ymd).n
  );
  const saldoAkhir = row.saldo_awal + tunai;
  const selisih = row.kas_fisik == null ? null : row.kas_fisik - saldoAkhir;
  return { tanggal: ymd, saldo_awal: row.saldo_awal, penjualan_tunai: tunai, saldo_akhir_sistem: saldoAkhir, kas_fisik: row.kas_fisik, selisih, diisi_oleh: userId || row.diisi_oleh };
}

app.get("/api/v1/reports/cash-reconciliation", authenticate, authorize("PEMILIK"), (req, res) => {
  ok(res, reconciliation(String(req.query.date || wibDate())));
});

app.put("/api/v1/reports/cash-reconciliation/:date", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const date = String(req.params.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(res, 400, "VALIDATION", "Tanggal tidak valid.");
  const saldo = Number(req.body?.saldo_awal);
  const fisik = req.body?.kas_fisik === "" || req.body?.kas_fisik == null ? null : Number(req.body.kas_fisik);
  if (!Number.isInteger(saldo) || saldo < 0) return fail(res, 400, "VALIDATION", "Format angka tidak valid!");
  if (fisik != null && (!Number.isInteger(fisik) || fisik < 0)) return fail(res, 400, "VALIDATION", "Format angka tidak valid!");
  reconciliation(date);
  getDb()
    .prepare("UPDATE rekonsiliasi_kas SET saldo_awal = ?, kas_fisik = ?, diisi_oleh = ?, diubah_pada = ? WHERE tanggal = ?")
    .run(saldo, fisik, req.auth.user.id_pengguna, utcSql(), date);
  audit(req.auth.user.id_pengguna, "REKONSILIASI", "rekonsiliasi_kas", date, { saldo, fisik }, req);
  ok(res, reconciliation(date));
});

function csvCell(value) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[;"\n]/.test(text)) text = `"${text.replaceAll('"', '""')}"`;
  return text;
}

app.get("/api/v1/reports/cash-reconciliation/export.csv", authenticate, authorize("PEMILIK"), (req, res) => {
  const data = reconciliation(String(req.query.date || wibDate()));
  const header = ["tanggal", "saldo_awal", "penjualan_tunai", "saldo_akhir_sistem", "kas_fisik", "selisih"];
  const line = [data.tanggal, data.saldo_awal, data.penjualan_tunai, data.saldo_akhir_sistem, data.kas_fisik ?? "", data.selisih ?? ""];
  const body = `\uFEFF${header.join(";")}\n${line.map(csvCell).join(";")}\n`;
  audit(req.auth.user.id_pengguna, "EKSPOR_CSV", "rekonsiliasi_kas", data.tanggal, null, req);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="rekonsiliasi-${data.tanggal}.csv"`);
  res.send(body);
});

app.get("/api/v1/users", authenticate, authorize("PEMILIK"), (_req, res) => {
  const rows = plains(
    getDb().prepare("SELECT id_pengguna, nama_pengguna, nama_lengkap, email, peran, aktif, wajib_ganti_sandi, terakhir_login FROM pengguna ORDER BY peran, nama_pengguna").all()
  );
  ok(res, rows);
});

app.post("/api/v1/users", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const username = String(req.body?.nama_pengguna || "").trim().toLowerCase();
  const nama = String(req.body?.nama_lengkap || "").trim();
  const password = String(req.body?.kata_sandi || "");
  if (!/^[a-z0-9._]{3,32}$/.test(username)) return fail(res, 400, "VALIDATION", "Username 3-32 karakter, huruf kecil, angka, titik, atau garis bawah.");
  if (nama.length < 3) return fail(res, 400, "VALIDATION", "Nama lengkap wajib diisi.");
  const message = assertPassword(password, username);
  if (message) return fail(res, 400, "VALIDATION", message);
  try {
    const now = utcSql();
    const info = getDb()
      .prepare(
        `INSERT INTO pengguna (nama_pengguna, nama_lengkap, kata_sandi, peran, aktif, wajib_ganti_sandi, dibuat_pada, diubah_pada)
         VALUES (?, ?, ?, 'KASIR', 1, 1, ?, ?)`
      )
      .run(username, nama, hashPassword(password), now, now);
    audit(req.auth.user.id_pengguna, "TAMBAH_PENGGUNA", "pengguna", Number(info.lastInsertRowid), { username }, req);
    ok(res, { id_pengguna: Number(info.lastInsertRowid) });
  } catch {
    fail(res, 409, "DUPLICATE", "Username sudah digunakan.");
  }
});

app.patch("/api/v1/users/:id", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const user = plain(getDb().prepare("SELECT * FROM pengguna WHERE id_pengguna = ?").get(id));
  if (!user) return fail(res, 404, "NOT_FOUND", "Pengguna tidak ditemukan.");
  if (typeof req.body?.aktif === "boolean") {
    if (id === req.auth.user.id_pengguna) return fail(res, 400, "VALIDATION", "Anda tidak dapat menonaktifkan akun sendiri.");
    if (user.peran === "PEMILIK" && req.body.aktif === false) {
      const owners = Number(getDb().prepare("SELECT COUNT(*) AS n FROM pengguna WHERE peran = 'PEMILIK' AND aktif = 1").get().n);
      if (owners <= 1) return fail(res, 400, "VALIDATION", "Harus selalu ada minimal satu pemilik aktif.");
    }
    getDb().prepare("UPDATE pengguna SET aktif = ?, diubah_pada = ? WHERE id_pengguna = ?").run(req.body.aktif ? 1 : 0, utcSql(), id);
    if (!req.body.aktif) revokeAll(id);
    audit(req.auth.user.id_pengguna, req.body.aktif ? "AKTIFKAN_AKUN" : "NONAKTIFKAN_AKUN", "pengguna", id, null, req);
  }
  ok(res, { ok: true });
});

app.post("/api/v1/users/:id/reset-password", authenticate, authorize("PEMILIK"), requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const user = plain(getDb().prepare("SELECT * FROM pengguna WHERE id_pengguna = ?").get(id));
  if (!user) return fail(res, 404, "NOT_FOUND", "Pengguna tidak ditemukan.");
  const temp = temporaryPassword();
  getDb().prepare("UPDATE pengguna SET kata_sandi = ?, wajib_ganti_sandi = 1, gagal_login = 0, terkunci_sampai = NULL, diubah_pada = ? WHERE id_pengguna = ?").run(hashPassword(temp), utcSql(), id);
  revokeAll(id);
  audit(req.auth.user.id_pengguna, "RESET_SANDI", "pengguna", id, null, req);
  ok(res, { kata_sandi_sementara: temp });
});

app.use((error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed") return fail(res, 400, "VALIDATION", "Format data tidak valid.");
  fail(res, 500, "SERVER", "Terjadi kesalahan pada server.");
});

if (require.main === module) {
  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => {
    console.log(`API Niki Eco POS siap di http://localhost:${port}`);
  });
}

module.exports = app;
