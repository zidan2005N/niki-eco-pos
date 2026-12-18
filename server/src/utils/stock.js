function stockStatus(jumlah, minimum) {
  const stok = Number(jumlah);
  const min = Number(minimum) || 0;
  if (stok <= min * 0.5) return "Kritis";
  if (stok <= min) return "Menipis";
  return "Cukup";
}

module.exports = { stockStatus };
