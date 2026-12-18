import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Banknote, Receipt } from "lucide-react";
import api, { formatRupiah } from "../api";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/ringkasan")
      .then((r) => setData(r.data))
      .catch((e) => setError(e.response?.data?.message || "Gagal memuat dashboard"));
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p>Memuat dashboard...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Dashboard Pemilik</h1>
        <p className="text-stone-500 text-sm">Ringkasan operasional Warung Mie Ayam Niki Eco hari ini.</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-orange-100 text-brand flex items-center justify-center">
            <Banknote />
          </div>
          <div>
            <p className="text-sm text-stone-500">Total Omzet Hari Ini</p>
            <p className="text-2xl font-extrabold">{formatRupiah(data.omzet_hari_ini)}</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-stone-100 flex items-center justify-center">
            <Receipt />
          </div>
          <div>
            <p className="text-sm text-stone-500">Jumlah Transaksi Harian</p>
            <p className="text-2xl font-extrabold">{data.jumlah_transaksi}</p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-bold mb-4">Tren Penjualan Harian</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.tren}>
                <XAxis dataKey="tanggal" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip formatter={(v) => formatRupiah(v)} />
                <Area type="monotone" dataKey="omzet" stroke="#c2410c" fill="#fed7aa" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold mb-3 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-500" /> Alert Stok
          </h2>
          <div className="space-y-2 max-h-64 overflow-auto">
            {data.alert_stok.length === 0 && (
              <p className="text-sm text-stone-500">Semua stok masih cukup.</p>
            )}
            {data.alert_stok.map((s) => (
              <div key={s.id_bahan} className="rounded-xl border border-orange-100 p-3">
                <div className="flex justify-between text-sm font-semibold">
                  <span>{s.nama_bahan}</span>
                  <span
                    className={s.status === "Kritis" ? "text-red-600" : "text-amber-600"}
                  >
                    {s.status}
                  </span>
                </div>
                <p className="text-xs text-stone-500">
                  {s.jumlah_stok} {s.satuan} · min {s.stok_minimum}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-5 border-b border-orange-50">
          <h2 className="font-bold">Pesanan Terbaru</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-orange-50 text-left">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th>Waktu</th>
              <th>Kasir</th>
              <th>Menu</th>
              <th>Metode</th>
              <th className="text-right pr-4">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.pesanan_terbaru.map((t) => (
              <tr key={t.id_transaksi} className="border-t border-orange-50">
                <td className="px-4 py-3 font-semibold">#{t.id_transaksi}</td>
                <td>{t.tanggal_transaksi}</td>
                <td>{t.nama_pengguna}</td>
                <td className="max-w-xs truncate">{t.ringkasan}</td>
                <td>{t.metode_pembayaran}</td>
                <td className="text-right pr-4 font-semibold">{formatRupiah(t.total_harga)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
