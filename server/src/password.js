const { randomBytes, scryptSync, timingSafeEqual } = require("crypto");

const COMMON = new Set(
  [
    "password", "password123", "123456789012", "123456789", "qwertyuiop", "adminadmin",
    "iloveyou123", "letmein1234", "welcome1234", "passw0rd123", "nikieco1234",
    "kasir123456", "pemilik1234", "rahasia1234", "indonesia123", "qwerty12345",
  ].map((item) => item.toLowerCase())
);

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  const [algo, salt, hash] = String(stored || "").split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const actual = Buffer.from(hash, "hex");
  const test = scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
  if (actual.length !== test.length) return false;
  return timingSafeEqual(actual, test);
}

function assertPassword(password, username) {
  const value = String(password || "");
  if (value.length < 12 || value.length > 128) {
    return "Kata sandi minimal 12 karakter dan maksimal 128 karakter.";
  }
  if (value.toLowerCase() === String(username || "").toLowerCase()) {
    return "Kata sandi tidak boleh sama dengan username.";
  }
  if (COMMON.has(value.toLowerCase())) {
    return "Kata sandi terlalu umum. Gunakan kata sandi yang lebih unik.";
  }
  return "";
}

function temporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(14);
  let out = "";
  for (let i = 0; i < 14; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

module.exports = { hashPassword, verifyPassword, assertPassword, temporaryPassword };
