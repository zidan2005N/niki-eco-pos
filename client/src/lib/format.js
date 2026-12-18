export function antrian(value) {
  if (value == null || value === "") return "-";
  return `A-${String(value).padStart(3, "0")}`;
}

export function rupiah(value) {
  const amount = Number(value || 0);
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export function waktu(value) {
  if (!value) return "-";
  const date = new Date(String(value).includes("T") ? value : `${String(value).replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${pick("day")} ${pick("month")} ${pick("year")} ${pick("hour")}:${pick("minute")}`;
}

export function tanggal(value) {
  return waktu(value).slice(0, -6);
}
