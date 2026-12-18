const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const dataDir = process.env.VERCEL ? "/tmp/niki-eco-pos" : path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "niki.sqlite");

let db;

function openDb() {
  fs.mkdirSync(dataDir, { recursive: true });
  db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
  `);
  migrate();
  const count = Number(db.prepare("SELECT COUNT(*) AS n FROM pengguna").get().n);
  if (count === 0) seed();
  return db;
}

function getDb() {
  if (!db) openDb();
  return db;
}

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pengguna (
      id_pengguna INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_pengguna TEXT NOT NULL UNIQUE,
      nama_lengkap TEXT NOT NULL,
      email TEXT UNIQUE,
      kata_sandi TEXT NOT NULL,
      peran TEXT NOT NULL CHECK (peran IN ('PEMILIK','KASIR')),
      aktif INTEGER NOT NULL DEFAULT 1,
      wajib_ganti_sandi INTEGER NOT NULL DEFAULT 0,
      gagal_login INTEGER NOT NULL DEFAULT 0,
      terkunci_sampai TEXT,
      terakhir_login TEXT,
      dibuat_pada TEXT NOT NULL,
      diubah_pada TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sesi (
      id_sesi TEXT PRIMARY KEY,
      id_pengguna INTEGER NOT NULL,
      csrf TEXT NOT NULL,
      ip TEXT,
      user_agent TEXT,
      dibuat_pada TEXT NOT NULL,
      aktivitas_terakhir TEXT NOT NULL,
      kedaluwarsa_pada TEXT NOT NULL,
      dicabut_pada TEXT,
      FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna)
    );

    CREATE TABLE IF NOT EXISTS percobaan_login (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kunci TEXT NOT NULL,
      waktu TEXT NOT NULL,
      berhasil INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS produk (
      id_produk INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_produk TEXT NOT NULL,
      sku TEXT NOT NULL UNIQUE,
      kategori TEXT NOT NULL,
      harga INTEGER NOT NULL CHECK (harga >= 0),
      harga_modal INTEGER CHECK (harga_modal IS NULL OR harga_modal >= 0),
      url_foto TEXT,
      deskripsi TEXT,
      satuan TEXT NOT NULL DEFAULT 'porsi',
      emoji TEXT NOT NULL DEFAULT '🍜',
      tersedia INTEGER NOT NULL DEFAULT 1,
      lacak_stok INTEGER NOT NULL DEFAULT 1,
      dihapus_pada TEXT,
      dibuat_pada TEXT NOT NULL,
      UNIQUE (nama_produk, kategori)
    );

    CREATE TABLE IF NOT EXISTS inventaris (
      id_inventaris INTEGER PRIMARY KEY AUTOINCREMENT,
      id_produk INTEGER NOT NULL UNIQUE,
      jumlah_stok INTEGER NOT NULL CHECK (jumlah_stok >= 0),
      satuan TEXT NOT NULL DEFAULT 'porsi',
      stok_minimum INTEGER NOT NULL DEFAULT 0 CHECK (stok_minimum >= 0),
      diubah_pada TEXT NOT NULL,
      FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
    );

    CREATE TABLE IF NOT EXISTS pergerakan_stok (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      id_produk INTEGER NOT NULL,
      tipe TEXT NOT NULL CHECK (tipe IN ('PENJUALAN','STOK_MASUK','PENYESUAIAN','PEMBATALAN')),
      jumlah INTEGER NOT NULL,
      stok_sebelum INTEGER NOT NULL,
      stok_sesudah INTEGER NOT NULL,
      id_transaksi INTEGER,
      id_pengguna INTEGER NOT NULL,
      catatan TEXT,
      dibuat_pada TEXT NOT NULL,
      FOREIGN KEY (id_produk) REFERENCES produk(id_produk),
      FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna)
    );

    CREATE TABLE IF NOT EXISTS transaksi (
      id_transaksi INTEGER PRIMARY KEY AUTOINCREMENT,
      no_transaksi TEXT NOT NULL UNIQUE,
      id_pengguna INTEGER NOT NULL,
      tipe_pesanan TEXT NOT NULL CHECK (tipe_pesanan IN ('MAKAN_DITEMPAT','BAWA_PULANG')),
      keterangan_meja TEXT,
      nama_pelanggan TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      total_harga INTEGER NOT NULL CHECK (total_harga = subtotal),
      metode_pembayaran TEXT NOT NULL CHECK (metode_pembayaran IN ('TUNAI','QRIS','TRANSFER')),
      jumlah_dibayar INTEGER NOT NULL,
      kembalian INTEGER NOT NULL,
      status_pembayaran TEXT NOT NULL CHECK (status_pembayaran IN ('LUNAS','BATAL')),
      status_pesanan TEXT NOT NULL CHECK (status_pesanan IN ('PROSES','SELESAI')),
      kunci_idempotensi TEXT NOT NULL UNIQUE,
      tanggal_transaksi TEXT NOT NULL,
      FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna)
    );

    CREATE TABLE IF NOT EXISTS item_transaksi (
      id_item_transaksi INTEGER PRIMARY KEY AUTOINCREMENT,
      id_transaksi INTEGER NOT NULL,
      id_produk INTEGER NOT NULL,
      nama_produk_snapshot TEXT NOT NULL,
      jumlah INTEGER NOT NULL CHECK (jumlah > 0),
      harga_saat_transaksi INTEGER NOT NULL,
      subtotal_item INTEGER NOT NULL,
      FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi),
      FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
    );

    CREATE TABLE IF NOT EXISTS rekonsiliasi_kas (
      tanggal TEXT PRIMARY KEY,
      saldo_awal INTEGER NOT NULL DEFAULT 0,
      kas_fisik INTEGER,
      diisi_oleh INTEGER,
      diubah_pada TEXT NOT NULL,
      FOREIGN KEY (diisi_oleh) REFERENCES pengguna(id_pengguna)
    );

    CREATE TABLE IF NOT EXISTS pengaturan (
      kunci TEXT PRIMARY KEY,
      nilai TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS log_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      id_pengguna INTEGER,
      aksi TEXT NOT NULL,
      entitas TEXT,
      id_entitas TEXT,
      ip TEXT,
      user_agent TEXT,
      detail TEXT,
      dibuat_pada TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transaksi_tanggal ON transaksi(tanggal_transaksi);
    CREATE INDEX IF NOT EXISTS idx_transaksi_status ON transaksi(status_pembayaran, status_pesanan);
    CREATE INDEX IF NOT EXISTS idx_item_transaksi ON item_transaksi(id_transaksi);
    CREATE INDEX IF NOT EXISTS idx_pergerakan_produk ON pergerakan_stok(id_produk, dibuat_pada);
    CREATE INDEX IF NOT EXISTS idx_sesi_pengguna ON sesi(id_pengguna);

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
  `);
  ensureColumn("transaksi", "nama_customer", "nama_customer TEXT");
  ensureColumn("transaksi", "no_hp_customer", "no_hp_customer TEXT");
  ensureColumn("transaksi", "no_antrian", "no_antrian INTEGER");
  ensureColumn("transaksi", "tanggal_wib", "tanggal_wib TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_antrian_harian ON transaksi(tanggal_wib, no_antrian) WHERE no_antrian IS NOT NULL");
}

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
  if (!columns.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
}

function isIndonesianPhone(value) {
  if (!/^(08\d{8,12}|\+62\d{8,12})$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 14;
}

function customerInput(body) {
  const nama = String(body.nama_customer || body.nama_pelanggan || "").trim();
  const hp = String(body.no_hp_customer || "").trim().replace(/[\s-]/g, "");
  const meja = String(body.keterangan_meja ?? body.no_meja ?? "").trim();
  if (!nama || nama.length > 80) {
    throw Object.assign(new Error("Nama customer wajib diisi."), { status: 400, code: "VALIDATION" });
  }
  if (!isIndonesianPhone(hp)) {
    throw Object.assign(new Error("No. HP customer wajib diisi dengan format 08xx atau +62xx (10–14 digit)."), { status: 400, code: "VALIDATION" });
  }
  if (!meja || meja.length > 40) {
    throw Object.assign(new Error("No. meja wajib diisi."), { status: 400, code: "VALIDATION" });
  }
  return { nama, hp, meja };
}

function recordStock(database, entry) {
  database
    .prepare(
      `INSERT INTO pergerakan_stok (id_produk, tipe, jumlah, stok_sebelum, stok_sesudah, id_transaksi, id_pengguna, catatan, dibuat_pada)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(entry.produkId, entry.tipePergerakan, entry.qty, entry.before, entry.after, entry.idTransaksi ?? null, entry.userId, entry.catatan ?? null, entry.waktu);
  database
    .prepare(
      `INSERT INTO stock_movements (produk_id, tipe, qty, stok_sebelum, stok_sesudah, referensi, user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(entry.produkId, entry.tipeMovement, entry.qty, entry.before, entry.after, entry.referensi ?? null, entry.userId, entry.waktu);
}

function num(value) {
  return typeof value === "bigint" ? Number(value) : value;
}

function plain(row) {
  if (!row) return null;
  const out = {};
  for (const [key, value] of Object.entries(row)) out[key] = num(value);
  return out;
}

function plains(rows) {
  return rows.map(plain);
}

function utcSql(date = new Date()) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function wibDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDays(ymd, days) {
  const date = new Date(`${ymd}T12:00:00+07:00`);
  date.setTime(date.getTime() + days * 86400000);
  return wibDate(date);
}

function atWib(ymd, hour, minute = 0) {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return utcSql(new Date(`${ymd}T${hh}:${mm}:00+07:00`));
}

function mondayOf(ymd) {
  const date = new Date(`${ymd}T12:00:00+07:00`);
  const day = date.getUTCDay();
  const delta = day === 0 ? 6 : day - 1;
  return addDays(ymd, -delta);
}

function audit(userId, aksi, entitas, idEntitas, detail, req) {
  getDb()
    .prepare(
      `INSERT INTO log_audit (id_pengguna, aksi, entitas, id_entitas, ip, user_agent, detail, dibuat_pada)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId ?? null,
      aksi,
      entitas ?? null,
      idEntitas == null ? null : String(idEntitas),
      req?.ip ?? null,
      req?.headers?.["user-agent"] ?? null,
      detail ? JSON.stringify(detail).slice(0, 2000) : null,
      utcSql()
    );
}

const MENU = [
  ["Mie Ayam Spesial", "Makanan Berat", 18000, 9000, "porsi", 40, 10, "Mie ayam klasik dengan topping ayam cincang", "🍜"],
  ["Mie Ayam Pangsit Rebus", "Makanan Berat", 20000, 10000, "porsi", 25, 10, "Mie ayam dengan pangsit rebus", "🍲"],
  ["Mie Ayam Bakso", "Makanan Berat", 22000, 11000, "porsi", 8, 10, "Mie ayam ditambah bakso sapi", "🥣"],
  ["Bakso Urat Besar", "Makanan Berat", 18000, 9000, "porsi", 4, 10, "Bakso urat ukuran besar", "🍖"],
  ["Mie Bakso Campur", "Makanan Berat", 23000, 12000, "porsi", 30, 8, "Mie, bakso, dan pangsit dalam satu mangkuk", "🍜"],
  ["Es Teh Manis", "Minuman Segar", 5000, 1500, "gelas", 50, 15, "Teh manis dingin", "🧋"],
  ["Es Jeruk Nipis", "Minuman Segar", 7000, 2500, "gelas", 6, 12, "Jeruk nipis peras segar", "🍋"],
  ["Jus Jeruk Peras", "Minuman Segar", 10000, 4000, "gelas", 20, 8, "Jeruk peras tanpa pengawet", "🍊"],
  ["Pangsit Goreng", "Snack & Tambahan", 8000, 3000, "pcs", 15, 8, "Pangsit goreng renyah", "🥟"],
  ["Bakso Halus", "Makanan Berat", 15000, 7000, "porsi", 0, 8, "Bakso halus kuah bening", "🥣"],
  ["Mie Ayam Jamur", "Makanan Berat", 19000, 9500, "porsi", 12, 8, "Mie ayam dengan jamur tiram", "🍜"],
  ["Es Campur", "Minuman Segar", 12000, 5000, "gelas", 18, 6, "Es campur buah, cincau, dan kelapa", "🍧"],
];

function seed() {
  const { hashPassword } = require("./password");
  const now = utcSql();
  const insertUser = db.prepare(
    `INSERT INTO pengguna (nama_pengguna, nama_lengkap, email, kata_sandi, peran, aktif, wajib_ganti_sandi, dibuat_pada, diubah_pada)
     VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?)`
  );
  insertUser.run("pemilik", "Hesti Suwaryani", "pemilik@nikieco.local", hashPassword("NikiEco2026!"), "PEMILIK", now, now);
  const kasir = insertUser.run("kasir", "Kasir Niki Eco", "kasir@nikieco.local", hashPassword("KasirNiki2026!"), "KASIR", now, now);
  const kasirId = Number(kasir.lastInsertRowid);

  db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?)").run("target_pesanan_harian", "200");
  db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?)").run("nama_usaha", "Warung Mie Ayam Niki Eco");

  const insertProduk = db.prepare(
    `INSERT INTO produk (nama_produk, sku, kategori, harga, harga_modal, deskripsi, satuan, emoji, tersedia, dibuat_pada)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  );
  const insertStok = db.prepare(
    `INSERT INTO inventaris (id_produk, jumlah_stok, satuan, stok_minimum, diubah_pada) VALUES (?, ?, ?, ?, ?)`
  );

  const ids = {};
  MENU.forEach((item, index) => {
    const [nama, kategori, harga, modal, satuan, stok, min, deskripsi, emoji] = item;
    const sku = `NK-${String(index + 1).padStart(3, "0")}`;
    const info = insertProduk.run(nama, sku, kategori, harga, modal, deskripsi, satuan, emoji, now);
    const id = Number(info.lastInsertRowid);
    ids[nama] = id;
    insertStok.run(id, stok, satuan, min, now);
  });

  const today = wibDate();
  const sales = [
    { day: -6, hour: 12, method: "TUNAI", bayar: 60000, customer: "Budi", meja: "1", items: [["Mie Ayam Spesial", 2], ["Es Teh Manis", 2]] },
    { day: -5, hour: 13, method: "QRIS", customer: "Sari", meja: "3", items: [["Mie Ayam Pangsit Rebus", 1], ["Jus Jeruk Peras", 1]] },
    { day: -4, hour: 18, method: "TUNAI", bayar: 50000, customer: "Andi", meja: "2", items: [["Mie Bakso Campur", 1], ["Pangsit Goreng", 2], ["Es Teh Manis", 1]] },
    { day: -3, hour: 11, method: "TRANSFER", customer: "Rina", items: [["Bakso Urat Besar", 2], ["Es Jeruk Nipis", 2]], tipe: "BAWA_PULANG" },
    { day: -2, hour: 19, method: "TUNAI", bayar: 100000, customer: "Dewi", meja: "4", items: [["Mie Ayam Bakso", 2], ["Es Campur", 2]] },
    { day: -1, hour: 12, method: "TUNAI", bayar: 50000, customer: "Fajar", meja: "1", items: [["Mie Ayam Spesial", 1], ["Es Teh Manis", 2]] },
    { day: -1, hour: 17, method: "QRIS", customer: "Lina", meja: "5", items: [["Mie Ayam Jamur", 1], ["Pangsit Goreng", 1]] },
    { day: 0, hour: 11, method: "TUNAI", bayar: 50000, customer: "Guest", meja: "2", items: [["Mie Ayam Spesial", 2], ["Es Teh Manis", 2]], status: "SELESAI" },
    { day: 0, hour: 12, method: "QRIS", customer: "Pak Joko", meja: "1", items: [["Mie Bakso Campur", 1], ["Es Campur", 1]], status: "SELESAI" },
    { day: 0, hour: 13, method: "TUNAI", bayar: 40000, customer: "Ayu", items: [["Mie Ayam Pangsit Rebus", 1], ["Jus Jeruk Peras", 1]], tipe: "BAWA_PULANG", status: "PROSES" },
    { day: 0, hour: 13, minute: 20, method: "TRANSFER", customer: "Rudi", meja: "6", items: [["Mie Ayam Bakso", 1], ["Es Jeruk Nipis", 1]], status: "PROSES" },
  ];

  const sold = {};
  for (const sale of sales) {
    for (const [nama, qty] of sale.items) sold[nama] = (sold[nama] || 0) + qty;
  }
  const bump = db.prepare("UPDATE inventaris SET jumlah_stok = jumlah_stok + ? WHERE id_produk = ?");
  for (const [nama, qty] of Object.entries(sold)) bump.run(qty, ids[nama]);

  const user = { id_pengguna: kasirId, nama_lengkap: "Kasir Niki Eco" };
  sales.forEach((sale, index) => {
    const ymd = addDays(today, sale.day);
    performCheckout(
      user,
      {
        items: sale.items.map(([nama, jumlah]) => ({ id_produk: ids[nama], jumlah })),
        tipe_pesanan: sale.tipe || "MAKAN_DITEMPAT",
        nama_pelanggan: sale.customer,
        nama_customer: sale.customer,
        no_hp_customer: "081234567890",
        keterangan_meja: sale.meja || "Bawa Pulang",
        metode_pembayaran: sale.method,
        jumlah_dibayar: sale.bayar || 0,
        status_pesanan: sale.status || "SELESAI",
      },
      `seed-${index + 1}`,
      atWib(ymd, sale.hour, sale.minute || (index % 20))
    );
  });

  db.prepare(
    `INSERT INTO rekonsiliasi_kas (tanggal, saldo_awal, kas_fisik, diisi_oleh, diubah_pada) VALUES (?, ?, NULL, ?, ?)`
  ).run(today, 500000, kasirId, now);
}

function nextNumber(database, ymd) {
  const prefix = `NK-${ymd.replaceAll("-", "")}-`;
  const row = database.prepare("SELECT no_transaksi FROM transaksi WHERE no_transaksi LIKE ? ORDER BY no_transaksi DESC LIMIT 1").get(`${prefix}%`);
  const seq = row ? Number(row.no_transaksi.slice(-4)) + 1 : 1;
  return prefix + String(seq).padStart(4, "0");
}

function nextAntrian(database, ymd) {
  const row = database.prepare("SELECT COALESCE(MAX(no_antrian), 0) AS n FROM transaksi WHERE tanggal_wib = ?").get(ymd);
  return Number(row.n) + 1;
}

function performCheckout(user, body, idemKey, when) {
  const database = getDb();
  const existing = plain(
    database.prepare("SELECT id_transaksi, id_pengguna FROM transaksi WHERE kunci_idempotensi = ?").get(idemKey)
  );
  if (existing) {
    if (existing.id_pengguna !== user.id_pengguna) {
      const error = new Error("Kunci pembayaran sudah dipakai.");
      error.status = 409;
      error.code = "IDEMPOTENCY_CONFLICT";
      throw error;
    }
    return orderDetail(existing.id_transaksi);
  }

  const merged = new Map();
  for (const item of body.items || []) {
    const id = Number(item.id_produk);
    const qty = Number(item.jumlah);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty <= 0 || qty > 99) {
      const error = new Error("Jumlah pesanan tidak valid.");
      error.status = 400;
      error.code = "INVALID_QTY";
      throw error;
    }
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  if (merged.size === 0) {
    const error = new Error("Keranjang kosong.");
    error.status = 400;
    error.code = "EMPTY_CART";
    throw error;
  }

  const ids = [...merged.keys()].sort((a, b) => a - b);
  const metode = body.metode_pembayaran;
  if (!["TUNAI", "QRIS", "TRANSFER"].includes(metode)) {
    const error = new Error("Metode pembayaran tidak valid.");
    error.status = 400;
    error.code = "INVALID_PAYMENT";
    throw error;
  }
  const tipe = body.tipe_pesanan === "BAWA_PULANG" ? "BAWA_PULANG" : "MAKAN_DITEMPAT";
  const pelanggan = customerInput(body);
  const waktu = when || utcSql();
  const ymd = wibDate(new Date(waktu.replace(" ", "T") + "Z"));

  database.exec("BEGIN IMMEDIATE");
  try {
    const lines = [];
    let subtotal = 0;
    const warnings = [];
    for (const id of ids) {
      const produk = plain(
        database
          .prepare(
            `SELECT p.id_produk, p.nama_produk, p.harga, p.tersedia, p.dihapus_pada, i.jumlah_stok, i.stok_minimum, i.satuan
             FROM produk p JOIN inventaris i ON i.id_produk = p.id_produk WHERE p.id_produk = ?`
          )
          .get(id)
      );
      const qty = merged.get(id);
      if (!produk || produk.dihapus_pada || !produk.tersedia) {
        throw Object.assign(new Error("Menu tidak tersedia."), { status: 409, code: "UNAVAILABLE" });
      }
      if (produk.jumlah_stok < qty) {
        throw Object.assign(new Error(`Stok tidak cukup: ${produk.nama_produk}`), { status: 409, code: "OUT_OF_STOCK" });
      }
      const lineTotal = produk.harga * qty;
      subtotal += lineTotal;
      lines.push({ produk, qty, lineTotal });
    }

    let dibayar = subtotal;
    let kembalian = 0;
    if (metode === "TUNAI") {
      dibayar = Number(body.jumlah_dibayar);
      if (!Number.isInteger(dibayar) || dibayar < subtotal) {
        throw Object.assign(new Error("Uang diterima kurang dari total."), { status: 400, code: "INSUFFICIENT_CASH" });
      }
      kembalian = dibayar - subtotal;
    }

    const no = nextNumber(database, ymd);
    const antrian = nextAntrian(database, ymd);
    const statusPesanan = body.status_pesanan === "SELESAI" ? "SELESAI" : "PROSES";
    const info = database
      .prepare(
        `INSERT INTO transaksi (
          no_transaksi, id_pengguna, tipe_pesanan, keterangan_meja, nama_pelanggan, nama_customer, no_hp_customer,
          no_antrian, tanggal_wib, subtotal, total_harga, metode_pembayaran, jumlah_dibayar, kembalian,
          status_pembayaran, status_pesanan, kunci_idempotensi, tanggal_transaksi
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'LUNAS', ?, ?, ?)`
      )
      .run(
        no,
        user.id_pengguna,
        tipe,
        pelanggan.meja,
        pelanggan.nama,
        pelanggan.nama,
        pelanggan.hp,
        antrian,
        ymd,
        subtotal,
        subtotal,
        metode,
        dibayar,
        kembalian,
        statusPesanan,
        idemKey,
        waktu
      );
    const idTransaksi = Number(info.lastInsertRowid);
    const insertItem = database.prepare(
      `INSERT INTO item_transaksi (id_transaksi, id_produk, nama_produk_snapshot, jumlah, harga_saat_transaksi, subtotal_item)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const updateStok = database.prepare("UPDATE inventaris SET jumlah_stok = ?, diubah_pada = ? WHERE id_produk = ?");

    for (const line of lines) {
      insertItem.run(idTransaksi, line.produk.id_produk, line.produk.nama_produk, line.qty, line.produk.harga, line.lineTotal);
      const after = line.produk.jumlah_stok - line.qty;
      updateStok.run(after, waktu, line.produk.id_produk);
      recordStock(database, {
        produkId: line.produk.id_produk,
        tipePergerakan: "PENJUALAN",
        tipeMovement: "keluar_penjualan",
        qty: -line.qty,
        before: line.produk.jumlah_stok,
        after,
        idTransaksi,
        userId: user.id_pengguna,
        catatan: no,
        referensi: String(idTransaksi),
        waktu,
      });
      if (line.produk.stok_minimum > 0 && after <= line.produk.stok_minimum) {
        warnings.push(`Stok sudah mau habis: ${line.produk.nama_produk}`);
      }
    }
    database.exec("COMMIT");
    return { ...orderDetail(idTransaksi), warnings };
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function orderDetail(id) {
  const database = getDb();
  const header = plain(database.prepare("SELECT * FROM transaksi WHERE id_transaksi = ?").get(id));
  if (!header) return null;
  const items = plains(database.prepare("SELECT * FROM item_transaksi WHERE id_transaksi = ?").all(id));
  const kasir = plain(database.prepare("SELECT nama_lengkap FROM pengguna WHERE id_pengguna = ?").get(header.id_pengguna));
  return { ...header, kasir: kasir?.nama_lengkap || "", items };
}

function saveOpname(user, body) {
  const incoming = Array.isArray(body?.items) ? body.items : [];
  const database = getDb();
  database.exec("BEGIN IMMEDIATE");
  try {
    const products = plains(
      database
        .prepare(
          `SELECT p.id_produk, p.nama_produk, i.jumlah_stok
           FROM produk p JOIN inventaris i ON i.id_produk = p.id_produk
           WHERE p.dihapus_pada IS NULL ORDER BY p.id_produk`
        )
        .all()
    );
    const byId = new Map();
    for (const item of incoming) {
      const id = Number(item.id_produk);
      if (byId.has(id)) throw Object.assign(new Error("Menu opname tidak boleh dobel."), { status: 400, code: "VALIDATION" });
      byId.set(id, item);
    }
    if (products.length === 0 || products.some((product) => !byId.has(product.id_produk)) || byId.size !== products.length) {
      throw Object.assign(new Error("Semua menu harus dihitung pada stok opname."), { status: 400, code: "VALIDATION" });
    }
    const lines = products.map((product) => {
      const raw = byId.get(product.id_produk);
      const fisik = Number(raw.stok_fisik);
      if (!Number.isInteger(fisik) || fisik < 0) {
        throw Object.assign(new Error(`Stok fisik ${product.nama_produk} harus angka 0 atau lebih.`), { status: 400, code: "VALIDATION" });
      }
      const selisih = fisik - product.jumlah_stok;
      const keterangan = String(raw.keterangan || "").trim().slice(0, 200);
      if (selisih !== 0 && keterangan.length < 3) {
        throw Object.assign(new Error(`Keterangan selisih wajib diisi untuk ${product.nama_produk}.`), { status: 400, code: "VALIDATION" });
      }
      return { ...product, fisik, selisih, keterangan };
    });
    const now = utcSql();
    const info = database
      .prepare("INSERT INTO stock_opname (tanggal, user_id, status, catatan, created_at) VALUES (?, ?, 'selesai', NULL, ?)")
      .run(wibDate(), user.id_pengguna, now);
    const opnameId = Number(info.lastInsertRowid);
    const insertItem = database.prepare(
      `INSERT INTO stock_opname_items (opname_id, produk_id, stok_sistem, stok_fisik, selisih, keterangan) VALUES (?, ?, ?, ?, ?, ?)`
    );
    const updateStok = database.prepare("UPDATE inventaris SET jumlah_stok = ?, diubah_pada = ? WHERE id_produk = ?");
    for (const line of lines) {
      insertItem.run(opnameId, line.id_produk, line.jumlah_stok, line.fisik, line.selisih, line.keterangan || null);
      if (line.selisih === 0) continue;
      updateStok.run(line.fisik, now, line.id_produk);
      recordStock(database, {
        produkId: line.id_produk,
        tipePergerakan: "PENYESUAIAN",
        tipeMovement: "penyesuaian_opname",
        qty: line.selisih,
        before: line.jumlah_stok,
        after: line.fisik,
        userId: user.id_pengguna,
        catatan: line.keterangan,
        referensi: `opname:${opnameId}`,
        waktu: now,
      });
    }
    database.exec("COMMIT");
    return opnameDetail(opnameId);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function opnameDetail(id) {
  const database = getDb();
  const header = plain(
    database
      .prepare(
        `SELECT o.*, u.nama_lengkap
         FROM stock_opname o JOIN pengguna u ON u.id_pengguna = o.user_id
         WHERE o.id = ?`
      )
      .get(id)
  );
  if (!header) return null;
  const items = plains(
    database
      .prepare(
        `SELECT i.*, p.nama_produk, p.emoji, inv.satuan
         FROM stock_opname_items i
         JOIN produk p ON p.id_produk = i.produk_id
         JOIN inventaris inv ON inv.id_produk = i.produk_id
         WHERE i.opname_id = ? ORDER BY p.nama_produk`
      )
      .all(id)
  );
  const kurang = items.reduce((sum, item) => sum + (item.selisih < 0 ? -item.selisih : 0), 0);
  const lebih = items.reduce((sum, item) => sum + (item.selisih > 0 ? item.selisih : 0), 0);
  return { ...header, items, kurang, lebih };
}

function listOpname() {
  return plains(
    getDb()
      .prepare(
        `SELECT o.id, o.tanggal, o.created_at, u.nama_lengkap,
                COUNT(i.id) AS jumlah_item,
                COALESCE(SUM(CASE WHEN i.selisih < 0 THEN -i.selisih ELSE 0 END), 0) AS kurang,
                COALESCE(SUM(CASE WHEN i.selisih > 0 THEN i.selisih ELSE 0 END), 0) AS lebih
         FROM stock_opname o
         JOIN pengguna u ON u.id_pengguna = o.user_id
         LEFT JOIN stock_opname_items i ON i.opname_id = o.id
         GROUP BY o.id
         ORDER BY o.id DESC
         LIMIT 20`
      )
      .all()
  );
}

function opnameSummary(from, to) {
  const row = plain(
    getDb()
      .prepare(
        `SELECT COUNT(DISTINCT o.id) AS jumlah_opname,
                COALESCE(SUM(CASE WHEN i.selisih < 0 THEN -i.selisih ELSE 0 END), 0) AS kurang,
                COALESCE(SUM(CASE WHEN i.selisih > 0 THEN i.selisih ELSE 0 END), 0) AS lebih
         FROM stock_opname o
         LEFT JOIN stock_opname_items i ON i.opname_id = o.id
         WHERE o.tanggal BETWEEN ? AND ?`
      )
      .get(from, to)
  );
  return { jumlah_opname: Number(row?.jumlah_opname || 0), kurang: Number(row?.kurang || 0), lebih: Number(row?.lebih || 0) };
}

function stockStatus(stok, minimum) {
  if (minimum > 0 && stok <= minimum * 0.5) return "Kritis";
  if (stok <= minimum) return "Menipis";
  return "Cukup";
}

module.exports = {
  openDb,
  getDb,
  plain,
  plains,
  utcSql,
  wibDate,
  addDays,
  mondayOf,
  atWib,
  audit,
  performCheckout,
  orderDetail,
  recordStock,
  saveOpname,
  opnameDetail,
  listOpname,
  opnameSummary,
  stockStatus,
  dbPath,
};
