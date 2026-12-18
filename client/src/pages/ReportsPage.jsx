import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../lib/api";
import { antrian, rupiah, waktu } from "../lib/format";
import { toast } from "../lib/toast";
import { Empty, PrimaryButton, Skeleton, StatusBadge } from "../components/ui";

const PERIODS = [
  ["today", "Hari ini"],
  ["week", "Minggu ini"],
  ["month", "Bulan ini"],
];

export default function ReportsPage() {
  const [period, setPeriod] = useState("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pageSize: 8 });
  const [page, setPage] = useState(1);
  const [alerts, setAlerts] = useState([]);
  const [cash, setCash] = useState(null);
  const [saldo, setSaldo] = useState("");
  const [fisik, setFisik] = useState("");
  const [error, setError] = useState("");
  const [trendNote, setTrendNote] = useState("");
  const [openId, setOpenId] = useState(null);

  const query = from && to ? `from=${from}&to=${to}` : `period=${period}`;

  async function load() {
    try {
      const [a, b, c, d, e] = await Promise.all([
        api(`/reports/summary?${query}`),
        api(`/reports/sales-trend?${query}`),
        api(`/reports/transactions?${query}&page=${page}&pageSize=8`),
        api("/inventory/low-stock"),
        api(`/reports/cash-reconciliation?date=${to || ""}`),
      ]);
      setSummary(a.data);
      setTrend(b.data);
      setTrendNote(b.meta?.keterangan || "");
      setRows(c.data);
      setMeta(c.meta);
      setAlerts(d.data);
      setCash(e.data);
      setSaldo(String(e.data.saldo_awal ?? ""));
      setFisik(e.data.kas_fisik == null ? "" : String(e.data.kas_fisik));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [period, from, to, page]);

  async function saveCash(event) {
    event.preventDefault();
    const result = await api(`/reports/cash-reconciliation/${cash.tanggal}`, { method: "PUT", body: { saldo_awal: Number(saldo), kas_fisik: fisik === "" ? null : Number(fisik) } });
    setCash(result.data);
    toast("ok", "Rekonsiliasi kas disimpan.");
  }

  async function download() {
    const response = await fetch(`/api/v1/reports/cash-reconciliation/export.csv?date=${cash.tanggal}`, { credentials: "include" });
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rekonsiliasi-${cash.tanggal}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!summary && !error) return <Skeleton className="h-80" />;
  if (error && !summary) return <Empty title="Gagal memuat laporan" text={error} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Laporan & Rekapitulasi</h1>
          <p className="text-sm text-stone-500">{summary.from} s.d. {summary.to}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" className={`h-11 rounded-full px-4 text-sm font-bold ${period === value && !from ? "bg-[#b23a1e] text-white" : "bg-white"}`} onClick={() => { setFrom(""); setTo(""); setPeriod(value); setPage(1); }}>{label}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-12 rounded-2xl border border-orange-100 bg-white px-3" />
        <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} className="h-12 rounded-2xl border border-orange-100 bg-white px-3" />
      </div>
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Total Penjualan" value={rupiah(summary.total_penjualan)} />
        <Card title="Total Pesanan" value={String(summary.total_pesanan)} hint={`Rata-rata ${summary.rata_per_jam.toFixed(2)} / jam`} />
        <Card title="Kas Masuk (Tunai)" value={rupiah(summary.kas_masuk)} hint={`${summary.persen_tunai}% dari total`} />
        <Card title="Menu Terlaris" value={summary.menu_terlaris ? summary.menu_terlaris.nama : "-"} hint={summary.menu_terlaris ? `${summary.menu_terlaris.jumlah} terjual` : ""} />
      </section>
      {summary.laba_kotor != null ? <p className="rounded-2xl bg-white px-4 py-3 text-sm font-bold">Laba kotor periode ini: {rupiah(summary.laba_kotor)}</p> : null}
      <p className="rounded-2xl bg-white px-4 py-3 text-sm font-bold">Selisih opname periode ini: kurang {summary.kurang || 0}, lebih {summary.lebih || 0} ({summary.jumlah_opname || 0} kali opname)</p>
      <article className="rounded-3xl bg-white p-5">
        <h2 className="mb-1 font-extrabold">Tren Penjualan</h2>
        {trendNote ? <p className="mb-3 text-sm text-stone-500">{trendNote}</p> : <div className="mb-3" />}
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend}>
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis />
              <Tooltip formatter={(value) => rupiah(value)} />
              <Bar dataKey="total" fill="#d94f1a" radius={8} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>
      <article className="rounded-3xl bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-extrabold">Stok Menipis</h2>
          <Link to="/inventory" className="text-sm font-bold text-[#b23a1e]">Lihat Semua Inventory</Link>
        </div>
        {alerts.length === 0 ? <p className="text-sm text-stone-500">Tidak ada menu di bawah stok minimum.</p> : (
          <div className="grid gap-2 md:grid-cols-2">
            {alerts.map((item) => (
              <div key={item.id_produk} className="flex items-center justify-between rounded-2xl bg-orange-50 px-3 py-2">
                <span className="font-bold">{item.nama_produk} · {item.jumlah_stok} {item.satuan}</span>
                <StatusBadge status={item.status_stok} />
              </div>
            ))}
          </div>
        )}
      </article>
      <article className="rounded-3xl bg-white p-5">
        <h2 className="mb-3 font-extrabold">Detail transaksi</h2>
        {rows.length === 0 ? <p>Tidak ada riwayat transaksi pada rentang tanggal ini.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="text-stone-500"><tr><th className="py-2">Antrian</th><th>No</th><th>Waktu</th><th>Pelanggan</th><th>No. HP</th><th>Meja</th><th>Metode</th><th>Total</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <Fragment key={row.id_transaksi}>
                    <tr className="border-t border-orange-50">
                      <td className="py-3 font-black text-[#b23a1e]">{antrian(row.no_antrian)}</td>
                      <td className="font-bold">{row.no_transaksi}</td>
                      <td>{waktu(row.tanggal_transaksi)}</td>
                      <td>{row.nama_customer || row.nama_pelanggan}</td>
                      <td>{row.no_hp_customer || "-"}</td>
                      <td>{row.keterangan_meja || "-"}</td>
                      <td>{row.metode_pembayaran}</td>
                      <td>
                        <button type="button" className="font-bold text-[#b23a1e]" onClick={() => setOpenId((current) => current === row.id_transaksi ? null : row.id_transaksi)}>
                          {rupiah(row.total_harga)}
                        </button>
                      </td>
                    </tr>
                    {openId === row.id_transaksi ? (
                      <tr key={`${row.id_transaksi}-detail`} className="border-t border-orange-50 bg-orange-50/60">
                        <td colSpan={8} className="px-3 py-3 text-sm">
                          <p className="font-bold">Detail transaksi</p>
                          <p>Customer: {row.nama_customer || row.nama_pelanggan} · {row.no_hp_customer || "-"} · Meja {row.keterangan_meja || "-"} · Antrian {antrian(row.no_antrian)}</p>
                          <p className="mt-1">{(row.items || []).map((item) => `${item.nama_produk_snapshot} ×${item.jumlah}`).join(", ") || "Tidak ada item."}</p>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3 flex justify-end gap-2 text-sm font-bold">
          <button type="button" className="h-11 rounded-xl bg-orange-50 px-3" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Sebelumnya</button>
          <button type="button" className="h-11 rounded-xl bg-orange-50 px-3" disabled={page * meta.pageSize >= meta.total} onClick={() => setPage((value) => value + 1)}>Berikutnya</button>
        </div>
      </article>
      {cash ? (
        <article className="rounded-3xl bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold">Rekonsiliasi Kas Harian · {cash.tanggal}</h2>
            <button type="button" className="h-11 rounded-2xl bg-[#3f1d16] px-4 text-sm font-bold text-white" onClick={download}>Unduh Laporan (CSV)</button>
          </div>
          <form onSubmit={saveCash} className="mb-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <label className="text-sm font-bold">Saldo awal<input value={saldo} onChange={(event) => setSaldo(event.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-orange-100 px-3" /></label>
            <label className="text-sm font-bold">Kas fisik<input value={fisik} onChange={(event) => setFisik(event.target.value)} placeholder="Hitungan uang di laci" className="mt-1 h-12 w-full rounded-2xl border border-orange-100 px-3" /></label>
            <PrimaryButton type="submit" className="self-end">Simpan</PrimaryButton>
          </form>
          <table className="w-full text-left text-sm">
            <tbody>
              <tr><td className="py-2">Saldo awal</td><td className="font-bold">{rupiah(cash.saldo_awal)}</td></tr>
              <tr><td className="py-2">Penjualan tunai</td><td className="font-bold">{rupiah(cash.penjualan_tunai)}</td></tr>
              <tr><td className="py-2">Saldo akhir sistem</td><td className="font-bold">{rupiah(cash.saldo_akhir_sistem)}</td></tr>
              <tr><td className="py-2">Kas fisik</td><td className="font-bold">{cash.kas_fisik == null ? "-" : rupiah(cash.kas_fisik)}</td></tr>
              <tr><td className="py-2">Selisih</td><td className="font-bold">{cash.selisih == null ? "-" : rupiah(cash.selisih)}</td></tr>
            </tbody>
          </table>
        </article>
      ) : null}
    </div>
  );
}

function Card({ title, value, hint }) {
  return (
    <article className="rounded-3xl bg-white p-5">
      <p className="text-sm font-bold text-stone-500">{title}</p>
      <p className="mt-2 text-xl font-black">{value}</p>
      {hint ? <p className="mt-1 text-sm text-stone-500">{hint}</p> : null}
    </article>
  );
}
