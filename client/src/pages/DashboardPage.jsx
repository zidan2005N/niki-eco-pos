import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../lib/api";
import { antrian, rupiah, waktu } from "../lib/format";
import { Empty, Skeleton, StatusBadge } from "../components/ui";

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [range, setRange] = useState("weekly");
  const [alerts, setAlerts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  async function load(nextRange = range) {
    try {
      const [a, b, c, d] = await Promise.all([
        api("/dashboard/summary"),
        api(`/dashboard/sales-trend?range=${nextRange}`),
        api("/dashboard/low-stock"),
        api("/dashboard/recent-orders"),
      ]);
      setSummary(a.data);
      setTrend(b.data.map((point) => ({ ...point, label: point.hari.slice(8) + "/" + point.hari.slice(5, 7) })));
      setAlerts(c.data);
      setOrders(d.data);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(() => load(), 30000);
    return () => clearInterval(timer);
  }, [range]);

  if (!summary && !error) {
    return <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-36" /><Skeleton className="h-36" /><Skeleton className="h-80 md:col-span-2" /></div>;
  }
  if (error && !summary) return <Empty title="Gagal memuat dashboard" text={error} />;

  const progress = Math.min(100, Math.round((summary.jumlah_transaksi / summary.target) * 100));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Dashboard</h1>
          <p className="text-sm text-stone-500">Ringkasan hari ini, zona WIB</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-2xl bg-white" onClick={() => load()} aria-label="Muat ulang"><RefreshCw size={18} /></button>
          <Link to="/pos" className="grid h-11 w-11 place-items-center rounded-2xl bg-[#d94f1a] font-black text-white" aria-label="Buka kasir">+</Link>
        </div>
      </div>
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-stone-500">Total Omzet Hari Ini</p>
          <p className="mt-2 text-3xl font-black text-[#b23a1e]">{rupiah(summary.omzet)}</p>
          <p className="mt-2 text-sm font-semibold">{summary.persen_vs_kemarin >= 0 ? "Naik" : "Turun"} {Math.abs(summary.persen_vs_kemarin)}% dibanding kemarin</p>
        </article>
        <article className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-stone-500">Jumlah Transaksi</p>
          <p className="mt-2 text-3xl font-black">{summary.jumlah_transaksi}</p>
          <p className="mt-2 text-sm">Target harian {summary.target} pesanan</p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-orange-100"><div className="h-full bg-[#d94f1a]" style={{ width: `${progress}%` }} /></div>
        </article>
      </section>
      <section className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <article className="rounded-3xl bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-extrabold">Tren Penjualan Harian</h2>
            <div className="rounded-full bg-orange-50 p-1 text-sm font-bold">
              <button type="button" className={`h-10 rounded-full px-3 ${range === "weekly" ? "bg-[#b23a1e] text-white" : ""}`} onClick={() => setRange("weekly")}>Mingguan</button>
              <button type="button" className={`h-10 rounded-full px-3 ${range === "monthly" ? "bg-[#b23a1e] text-white" : ""}`} onClick={() => setRange("monthly")}>Bulanan</button>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => rupiah(value)} />
                <Bar dataKey="total" fill="#d94f1a" radius={8} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="rounded-3xl bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-extrabold">Alert Stok</h2>
            <Link to="/inventory" className="text-sm font-bold text-[#b23a1e]">Kelola Inventori</Link>
          </div>
          <div className="space-y-2">
            {alerts.length === 0 ? <p className="text-sm text-stone-500">Semua stok menu aman.</p> : alerts.map((item) => (
              <div key={item.id_produk} className="flex items-center justify-between gap-2 rounded-2xl bg-orange-50 px-3 py-2">
                <div>
                  <p className="font-bold">{item.emoji} {item.nama_produk}</p>
                  <p className="text-xs text-stone-500">{item.jumlah_stok} {item.satuan} · minimum {item.stok_minimum}</p>
                </div>
                <StatusBadge status={item.status_stok} />
              </div>
            ))}
          </div>
        </article>
      </section>
      <article className="rounded-3xl bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-extrabold">Pesanan Terbaru</h2>
          <Link to="/pos" className="text-sm font-bold text-[#b23a1e]">Lihat Semua</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-stone-500"><tr><th className="py-2">No</th><th>Pelanggan</th><th>Item</th><th>Waktu</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id_transaksi} className="border-t border-orange-50">
                  <td className="py-3 font-bold">{antrian(order.no_antrian)} · {order.no_transaksi}</td>
                  <td>{order.nama_customer || order.nama_pelanggan}{order.no_hp_customer ? ` · ${order.no_hp_customer}` : ""}{order.keterangan_meja ? ` · Meja ${order.keterangan_meja}` : ""}</td>
                  <td>{order.items.map((item) => `${item.nama_produk_snapshot} ×${item.jumlah}`).join(", ")}</td>
                  <td>{waktu(order.tanggal_transaksi)}</td>
                  <td>{rupiah(order.total_harga)}</td>
                  <td><StatusBadge status={order.status_pesanan} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
