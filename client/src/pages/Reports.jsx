import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api, { formatRupiah } from "../api";

const ranges = [
  { id: "hari", label: "Hari ini" },
  { id: "minggu", label: "Minggu ini" },
  { id: "bulan", label: "Bulan ini" },
];

export default function Reports() {
  const [range, setRange] = useState("hari");
  const [data, setData] = useState(null);
  const [saldo, setSaldo] = useState("200000");

  async function load(r = range) {
    const res = await api.get("/laporan", { params: { range: r } });
    setData(res.data);
  }

  useEffect(() => {
    load(range);
  }, [range]);

  async function simpanSaldo(e) {
    e.preventDefault();
    await api.post("/kas", { saldo_awal: Number(saldo) });
    await load();
  }

  async function unduh() {
    const token = localStorage.getItem("niki_token");
    const res = await fetch(`/api/laporan/csv?range=${range}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-niki-eco-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!data) return <p>Memuat laporan...</p>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Reports</h1>
          <p className="text-sm text-stone-500">Omzet, rekonsiliasi kas, dan unduhan CSV.</p>
        </div>
        <div className="flex gap-2">
          {ranges.map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                range === r.id ? "bg-brand text-white" : "bg-white border"
              }`}
            >
              {r.label}
            </button>
          ))}
          <button onClick={unduh} className="rounded-xl bg-ink text-white px-4 py-2 text-sm font-semibold">
            Unduh Laporan (CSV)
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <Stat label="Omzet" value={formatRupiah(data.ringkasan.omzet)} />
        <Stat label="Transaksi" value={data.ringkasan.jumlah} />
        <Stat label="Cash" value={formatRupiah(data.ringkasan.cash)} />
        <Stat label="QRIS + Transfer" value={formatRupiah(Number(data.ringkasan.qris) + Number(data.ringkasan.transfer))} />
      </div>

      <div className="card p-5">
        <h2 className="font-bold mb-4">Tren Omzet</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.tren}>
              <XAxis dataKey="tanggal" />
              <YAxis tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip formatter={(v) => formatRupiah(v)} />
              <Area dataKey="omzet" stroke="#c2410c" fill="#fed7aa" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <form onSubmit={simpanSaldo} className="card p-5 flex flex-wrap gap-3 items-end">
        <label className="text-sm font-medium">
          Saldo awal kas hari ini
          <input
            type="number"
            className="mt-1 block rounded-xl border px-3 py-2"
            value={saldo}
            onChange={(e) => setSaldo(e.target.value)}
          />
        </label>
        <button className="rounded-xl bg-brand text-white px-4 py-2 font-semibold">Simpan Saldo Awal</button>
      </form>

      <div className="card overflow-hidden">
        <div className="p-5 border-b border-orange-50">
          <h2 className="font-bold">Rekonsiliasi Kas Harian</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-orange-50 text-left">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th>Saldo Awal</th>
              <th>Penjualan</th>
              <th>Penjualan Cash</th>
              <th>Saldo Akhir</th>
            </tr>
          </thead>
          <tbody>
            {data.rekonsiliasi.map((r) => (
              <tr key={r.tanggal} className="border-t border-orange-50">
                <td className="px-4 py-3">{r.tanggal}</td>
                <td>{formatRupiah(r.saldo_awal)}</td>
                <td>{formatRupiah(r.penjualan)}</td>
                <td>{formatRupiah(r.penjualan_cash)}</td>
                <td className="font-bold">{formatRupiah(r.saldo_akhir)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="text-xl font-extrabold">{value}</p>
    </div>
  );
}
